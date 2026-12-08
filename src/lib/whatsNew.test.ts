import { describe, expect, it } from "vite-plus/test";
import { whatsNew } from "../whatsNew.ts";
import {
  chooseShow,
  markSeen,
  MAX_TOOLTIPS,
  seenIds,
  SEEN_UP_TO,
  unseenEntries,
  type WhatsNewEntry,
} from "./whatsNew.ts";

const entry = (id: string, date: string, target?: string): WhatsNewEntry => ({
  id,
  date,
  title: { en: id, nl: id },
  text: { en: id, nl: id },
  target,
});

const old = entry("old", "2026-10-16");
const big = entry("big", "2026-12-10");
const small = entry("small", "2026-12-12", "settings-tab");
const smaller = entry("smaller", "2026-12-14", "list-menu");
const created = "2026-10-01T09:00:00Z";

describe("seenIds", () => {
  it("reads a list of ids and ignores anything else", () => {
    expect(seenIds(["a", 3, "b"])).toEqual(["a", "b"]);
    expect(seenIds(undefined)).toEqual([]);
    expect(seenIds("a")).toEqual([]);
  });
});

describe("unseenEntries", () => {
  it("skips everything up to v1.1.2, even with nothing saved", () => {
    expect(unseenEntries([old, big], [], created)).toEqual([big]);
    expect(old.date <= SEEN_UP_TO).toBe(true);
  });

  it("skips what they've seen, newest first", () => {
    expect(unseenEntries([big, small, smaller], ["small"], created)).toEqual([smaller, big]);
  });

  it("shows a new account nothing from before or on the day it was made", () => {
    expect(unseenEntries([big, small], [], "2026-12-12T08:00:00Z")).toEqual([]);
  });

  it("shows nothing without a creation date", () => {
    expect(unseenEntries([big], [], undefined)).toEqual([]);
  });
});

describe("chooseShow", () => {
  it("shows nothing when nothing is new", () => {
    expect(chooseShow([])).toBeUndefined();
  });

  it("points out a few small changes one by one, oldest first", () => {
    expect(chooseShow([smaller, small])).toEqual({ kind: "tooltip", entry: small });
  });

  it("uses the card when one change is big", () => {
    expect(chooseShow([small, big])).toEqual({ kind: "card", entries: [small, big] });
  });

  it("uses the card when they skipped updates and many small changes piled up", () => {
    const many = Array.from({ length: MAX_TOOLTIPS + 1 }, (_, i) =>
      entry(`s${i}`, "2026-12-20", "x"),
    );
    expect(chooseShow(many)?.kind).toBe("card");
  });
});

describe("markSeen", () => {
  it("adds the shown ids once", () => {
    expect(markSeen(["a"], [big, entry("a", "2026-12-20")])).toEqual(["a", "big"]);
  });
});

describe("the whatsNew file", () => {
  it("has unique ids and real dates", () => {
    const ids = whatsNew.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of whatsNew) expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("has text in every language", () => {
    for (const e of whatsNew) {
      expect(e.title.en && e.title.nl && e.text.en && e.text.nl).toBeTruthy();
    }
  });
});
