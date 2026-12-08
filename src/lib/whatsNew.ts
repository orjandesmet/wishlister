import type { Locale } from "../i18n/locale.ts";

/**
 * "What's new" after an update (#194). The entries themselves are hand-written in
 * src/whatsNew.ts; this file decides which ones someone hasn't seen yet and how to
 * show them. Kept free of Supabase, like the components, so stories and tests can use it.
 */

/** Text in every language the app speaks. */
export type Localized = Record<Locale, string>;

export type WhatsNewEntry = {
  /** Never changes once released: accounts remember which ids they've seen. */
  id: string;
  /** When it was written (YYYY-MM-DD). Accounts made after that day never see it. */
  date: string;
  /** The release it shipped in, when known. Only shown in the full list. */
  version?: string;
  title: Localized;
  text: Localized;
  /**
   * A small change: shown as a tooltip on the element with this `data-whats-new`
   * value, once it's on screen. Left out for a bigger change, which gets the card.
   */
  target?: string;
};

/**
 * The day v1.1.2 was released, the last version before this feature. Everyone counts as
 * having seen the entries up to then: those are the earlier releases, for the full list.
 */
export const SEEN_UP_TO = "2026-11-25";

/** How the unseen entries are shown: one card listing them all, or tooltips one by one. */
export type WhatsNewShow =
  | { kind: "card"; entries: WhatsNewEntry[] }
  | { kind: "tooltip"; entry: WhatsNewEntry };

/**
 * More unseen small changes than this means they skipped a few updates: then the
 * card lists everything instead of a row of tooltips.
 */
export const MAX_TOOLTIPS = 2;

/** The ids an account has seen, from its user metadata. Anything unexpected counts as none. */
export function seenIds(saved: unknown): string[] {
  return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
}

/**
 * The entries this account hasn't seen, newest first.
 *
 * - Only entries written after the day the account was made: a new account sees nothing,
 *   everything is new to them anyway. Without a creation date, nothing shows.
 * - Everyone counts as having seen v1.1.2 (entries dated up to SEEN_UP_TO), so an account
 *   with nothing saved yet sees only what came after.
 */
export function unseenEntries(
  entries: readonly WhatsNewEntry[],
  seen: readonly string[],
  accountCreatedAt: string | undefined,
): WhatsNewEntry[] {
  if (!accountCreatedAt) return [];
  const createdDay = accountCreatedAt.slice(0, 10);
  const seenSet = new Set(seen);
  return entries
    .filter((entry) => entry.date > SEEN_UP_TO && entry.date > createdDay && !seenSet.has(entry.id))
    .toSorted((a, b) => b.date.localeCompare(a.date));
}

/**
 * Tooltips when every unseen entry is a small change and there are only a few,
 * shown one at a time (oldest first, as they came). Otherwise one card with them all.
 */
export function chooseShow(unseen: readonly WhatsNewEntry[]): WhatsNewShow | undefined {
  if (unseen.length === 0) return undefined;
  const allSmall = unseen.every((entry) => entry.target);
  if (allSmall && unseen.length <= MAX_TOOLTIPS) {
    return { kind: "tooltip", entry: unseen[unseen.length - 1] };
  }
  return { kind: "card", entries: [...unseen] };
}

/** The ids to save after these entries were shown: the old ones plus these, without repeats. */
export function markSeen(seen: readonly string[], shown: readonly WhatsNewEntry[]): string[] {
  return [...new Set([...seen, ...shown.map((entry) => entry.id)])];
}
