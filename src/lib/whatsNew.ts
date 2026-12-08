import type { Locale } from "../i18n/locale.ts";
import { compareReleases, isReleaseTag } from "./appVersion.ts";

/**
 * "What's new" after an update (#194). The entries themselves are hand-written in
 * src/whatsNew.ts; this file decides which ones someone hasn't seen yet and how to
 * show them. Kept free of Supabase, like the components, so stories and tests can use it.
 */

/** Text in every language the app speaks. */
export type Localized = Record<Locale, string>;

/** What a new entry says until its release is tagged; a workflow then fills in the tag. */
export const NEXT = "next";

/**
 * How an entry pops up after the update that brings it. Every entry says so itself:
 * - "card": a bigger change, in the card that opens on any page;
 * - "tooltip": a small change, pointed out on the element with this `data-whats-new`
 *   value once it's on screen;
 * - "list": never pops up, only in the full list in Settings.
 */
export type WhatsNewDisplay =
  | { display: "card" }
  | { display: "tooltip"; target: string }
  | { display: "list" };

export type WhatsNewEntry = {
  /** Never changes: stories, tests and `?whatsNew=<id>` find it by this. */
  id: string;
  /** The release it ships in (v1.2.0), or "next" while that release has no tag yet. */
  version: string;
  title: Localized;
  text: Localized;
} & WhatsNewDisplay;

export type WhatsNewTooltipEntry = WhatsNewEntry & { display: "tooltip" };

/** How the unseen entries are shown: one card listing them all, or tooltips one by one. */
export type WhatsNewShow =
  | { kind: "card"; entries: WhatsNewEntry[] }
  | { kind: "tooltip"; entry: WhatsNewTooltipEntry };

/** The last version before this feature: what accounts with nothing saved count as having seen. */
export const BASELINE_VERSION = "v1.1.2";

/**
 * More unseen small changes than this means they skipped a few updates: then the
 * card lists everything instead of a row of tooltips.
 */
export const MAX_TOOLTIPS = 2;

/**
 * The release an entry belongs to in this build. A "next" entry in a build of a release
 * tag shipped in exactly that release; anywhere else (dev, a deploy preview) it's still
 * upcoming, and stays "next".
 */
export function entryVersion(entry: WhatsNewEntry, appVersion: string | undefined): string {
  if (entry.version === NEXT && isReleaseTag(appVersion)) return appVersion;
  return entry.version;
}

/** Newest first; "next" is newer than any release. */
function compareVersions(a: string, b: string): number {
  if (a === b) return 0;
  if (a === NEXT) return 1;
  if (b === NEXT) return -1;
  return compareReleases(a, b);
}

/** Every entry, newest release first, keeping the file's order within a release. */
export function sortEntries(
  entries: readonly WhatsNewEntry[],
  appVersion: string | undefined,
): WhatsNewEntry[] {
  return entries.toSorted((a, b) =>
    compareVersions(entryVersion(b, appVersion), entryVersion(a, appVersion)),
  );
}

/**
 * The entries from releases after `lastSeen`, newest first. Nothing saved counts as
 * BASELINE_VERSION, so after this ships existing accounts see only what came after it.
 */
export function unseenEntries(
  entries: readonly WhatsNewEntry[],
  lastSeen: unknown,
  appVersion: string | undefined,
): WhatsNewEntry[] {
  const seen = typeof lastSeen === "string" && isReleaseTag(lastSeen) ? lastSeen : BASELINE_VERSION;
  return sortEntries(entries, appVersion).filter(
    (entry) => compareVersions(entryVersion(entry, appVersion), seen) > 0,
  );
}

const isTooltip = (entry: WhatsNewEntry): entry is WhatsNewTooltipEntry =>
  entry.display === "tooltip";

/**
 * Tooltips when every unseen entry that pops up is a tooltip and there are only a few,
 * shown one at a time (oldest first, as they came). Otherwise one card with them all,
 * tooltips included: they skipped a few updates. "list" entries never pop up.
 */
export function chooseShow(unseen: readonly WhatsNewEntry[]): WhatsNewShow | undefined {
  const shown = unseen.filter((entry) => entry.display !== "list");
  if (shown.length === 0) return undefined;
  const tooltips = shown.filter(isTooltip);
  if (tooltips.length === shown.length && tooltips.length <= MAX_TOOLTIPS) {
    return { kind: "tooltip", entry: tooltips[tooltips.length - 1] };
  }
  return { kind: "card", entries: shown };
}

/** The version to show beside an entry in the full list; nothing while it's still upcoming. */
export function shownVersion(entry: WhatsNewEntry, appVersion: string | undefined) {
  const version = entryVersion(entry, appVersion);
  return version === NEXT ? undefined : version;
}

/** Entries in a row that share a release, for the full list. `version` is undefined for upcoming ones. */
export function groupByVersion(
  entries: readonly WhatsNewEntry[],
  appVersion: string | undefined,
): { version: string | undefined; entries: WhatsNewEntry[] }[] {
  const groups: { version: string | undefined; entries: WhatsNewEntry[] }[] = [];
  for (const entry of entries) {
    const version = shownVersion(entry, appVersion);
    const last = groups.at(-1);
    if (last && last.version === version) last.entries.push(entry);
    else groups.push({ version, entries: [entry] });
  }
  return groups;
}
