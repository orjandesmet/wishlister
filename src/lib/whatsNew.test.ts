import { describe, expect, it } from "vite-plus/test";
import { whatsNew } from "../whatsNew.ts";
import {
  BASELINE_VERSION,
  chooseShow,
  entryVersion,
  groupByVersion,
  MAX_TOOLTIPS,
  NEXT,
  shownVersion,
  sortEntries,
  unseenEntries,
  type WhatsNewEntry,
} from "./whatsNew.ts";

const entry = (id: string, version: string, target?: string): WhatsNewEntry => ({
  id,
  version,
  title: { en: id, nl: id },
  text: { en: id, nl: id },
  ...(target ? { display: "tooltip", target } : { display: "card" }),
});

const old = entry("old", "v0.1.0");
const baseline = entry("baseline", BASELINE_VERSION);
const big = entry("big", "v1.2.0");
const small = entry("small", "v1.3.0", "settings-tab");
const upcoming = entry("upcoming", NEXT, "list-menu");

describe("entryVersion", () => {
  it('counts "next" as the release being built', () => {
    expect(entryVersion(upcoming, "v1.4.0")).toBe("v1.4.0");
  });

  it('keeps "next" on dev and deploy previews', () => {
    expect(entryVersion(upcoming, "abc1234")).toBe(NEXT);
    expect(entryVersion(upcoming, undefined)).toBe(NEXT);
    expect(shownVersion(upcoming, "abc1234")).toBeUndefined();
  });

  it("leaves released entries alone", () => {
    expect(entryVersion(big, "v1.4.0")).toBe("v1.2.0");
  });
});

describe("sortEntries", () => {
  it("puts the newest release first and upcoming entries before it", () => {
    expect(sortEntries([old, big, upcoming, small], "abc1234")).toEqual([
      upcoming,
      small,
      big,
      old,
    ]);
  });

  it("compares numbers, not text", () => {
    const ten = entry("ten", "v0.10.0");
    expect(sortEntries([entry("nine", "v0.9.0"), ten], undefined)[0]).toBe(ten);
  });
});

describe("unseenEntries", () => {
  it("counts an account with nothing saved as having seen v1.1.2", () => {
    expect(unseenEntries([old, baseline, big], undefined, "v1.2.0")).toEqual([big]);
  });

  it("shows only releases after the last one seen, newest first", () => {
    expect(unseenEntries([big, small, upcoming], "v1.2.0", "v1.4.0")).toEqual([upcoming, small]);
  });

  it("shows nothing once they've seen the release being run", () => {
    expect(unseenEntries([big, small, upcoming], "v1.4.0", "v1.4.0")).toEqual([]);
  });

  it("shows upcoming entries on a deploy preview", () => {
    expect(unseenEntries([small, upcoming], "v1.3.0", "abc1234")).toEqual([upcoming]);
  });
});

describe("chooseShow", () => {
  it("shows nothing when nothing is new", () => {
    expect(chooseShow([])).toBeUndefined();
  });

  it("points out a few small changes one by one, oldest first", () => {
    expect(chooseShow([upcoming, small])).toEqual({ kind: "tooltip", entry: small });
  });

  it("never pops up list-only entries", () => {
    const quiet: WhatsNewEntry = { ...big, id: "quiet", display: "list" };
    expect(chooseShow([quiet])).toBeUndefined();
    expect(chooseShow([small, quiet])).toEqual({ kind: "tooltip", entry: small });
  });

  it("uses the card when one change is big", () => {
    expect(chooseShow([small, big])).toEqual({ kind: "card", entries: [small, big] });
  });

  it("uses the card when they skipped updates and many small changes piled up", () => {
    const many = Array.from({ length: MAX_TOOLTIPS + 1 }, (_, i) => entry(`s${i}`, NEXT, "x"));
    expect(chooseShow(many)?.kind).toBe("card");
  });
});

describe("the whatsNew file", () => {
  it('has unique ids and a release tag or "next" as version', () => {
    const ids = whatsNew.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of whatsNew) expect(e.version).toMatch(/^(next|v\d+\.\d+\.\d+)$/);
  });

  it("has text in every language", () => {
    for (const e of whatsNew) {
      expect(e.title.en && e.title.nl && e.text.en && e.text.nl).toBeTruthy();
    }
  });
});

describe("groupByVersion", () => {
  it("puts entries of one release together, upcoming ones without a version", () => {
    const sameRelease = entry("same", "v1.2.0");
    expect(groupByVersion([upcoming, big, sameRelease, old], "abc1234")).toEqual([
      { version: undefined, entries: [upcoming] },
      { version: "v1.2.0", entries: [big, sameRelease] },
      { version: "v0.1.0", entries: [old] },
    ]);
  });
});
