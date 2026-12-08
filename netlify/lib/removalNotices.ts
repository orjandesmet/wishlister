// Tells buyers that the list's owner removed something they bought (#89), so
// they can cancel their order while that's still possible.
//
// The owner doesn't know it was bought: the database keeps the item, hidden from
// the owner but still shown as bought to everyone else, until the buyer undoes
// "I bought this". See supabase/migrations/20261025120000_removed_bought_items.sql.
//
// Like the digest, the texts live here instead of in src/i18n (which holds JSX).
import type { SupabaseClient } from "@supabase/supabase-js";
import { footerHtml, siteBase, textsFor, type EmailLocale } from "./emailParts.ts";
import { escapeHtml, type Email } from "./mail.ts";
import { sendClaimedNotices, type NoticeKind } from "./notices.ts";

/** One row of claim_removal_notices(): one removed item, for its buyer. */
export type RemovalRow = {
  item_id: string;
  item_name: string;
  list_id: string;
  list_name: string;
  occasion_name: string | null;
  email: string;
  locale: string;
  /**
   * A suggestion (#191), removed by its suggester or a child's parent: the list's
   * owner never saw it. Missing before migration 20261208120000.
   */
  suggestion?: boolean;
};

type Texts = {
  subject: (item: string, list: string) => string;
  /** `item` and `list` come escaped for the HTML version. */
  removed: (item: string, list: string) => string;
  youBought: (occasion: string | null) => string;
  suggestionSubject: (item: string, list: string) => string;
  suggestionRemoved: (item: string, list: string) => string;
  youBoughtSuggestion: (occasion: string | null) => string;
  cancel: string;
  keep: string;
  open: string;
  footer: string;
};

const texts: Record<EmailLocale, Texts> = {
  en: {
    subject: (item, list) => `${list} removed "${item}" from their wishlist`,
    removed: (item, list) => `${list} removed ${item} from their wishlist.`,
    youBought: (occasion) =>
      `You marked it as bought${occasion ? ` for ${occasion}` : ""}. They don't know that.`,
    suggestionSubject: (item, list) => `The suggestion "${item}" for ${list} was removed`,
    suggestionRemoved: (item, list) =>
      `${item}, suggested for ${list}'s wishlist, was removed by whoever suggested it, or by a parent.`,
    youBoughtSuggestion: (occasion) =>
      `You marked it as bought${occasion ? ` for ${occasion}` : ""}.`,
    cancel:
      'Can you still cancel your order? Then undo "I bought this" in the app, and the item is gone for good.',
    keep: "If you keep it, the others still see it as bought, so nobody buys it twice.",
    open: "Open the list",
    footer: "You get this email because you marked this item as bought in Wishlister.",
  },
  nl: {
    subject: (item, list) => `${list} heeft "${item}" van het lijstje gehaald`,
    removed: (item, list) => `${list} heeft ${item} van het lijstje gehaald.`,
    youBought: (occasion) =>
      `Jij had het gekocht${occasion ? ` voor ${occasion}` : ""}. Dat weten ze niet.`,
    suggestionSubject: (item, list) => `Het voorstel "${item}" voor ${list} is verwijderd`,
    suggestionRemoved: (item, list) =>
      `${item}, voorgesteld voor het verlanglijstje van ${list}, is verwijderd door wie het voorstelde, of door een ouder.`,
    youBoughtSuggestion: (occasion) => `Jij had het gekocht${occasion ? ` voor ${occasion}` : ""}.`,
    cancel:
      'Kun je je bestelling nog annuleren? Maak dan "Ik heb dit gekocht" ongedaan in de app, dan verdwijnt het voorgoed.',
    keep: "Hou je het, dan zien de anderen het nog als gekocht, zodat niemand het dubbel koopt.",
    open: "Lijstje openen",
    footer: "Je krijgt deze e-mail omdat je dit als gekocht hebt aangeduid in Wishlister.",
  },
};

/** One email per removed item. `siteUrl` is where the app runs, for the link. */
export function buildRemovalEmails(rows: RemovalRow[], siteUrl: string): Email[] {
  const site = siteBase(siteUrl);
  return rows.map((row) => {
    const t = textsFor(texts, row.locale);
    const listUrl = `${site}/lists/${row.list_id}`;
    const removed = row.suggestion ? t.suggestionRemoved : t.removed;
    const youBought = row.suggestion ? t.youBoughtSuggestion : t.youBought;
    const subject = row.suggestion ? t.suggestionSubject : t.subject;
    const html = [
      `<p>${removed(`<strong>${escapeHtml(row.item_name)}</strong>`, escapeHtml(row.list_name))}</p>`,
      `<p>${escapeHtml(youBought(row.occasion_name))}</p>`,
      `<p>${escapeHtml(t.cancel)}</p>`,
      `<p>${escapeHtml(t.keep)}</p>`,
      `<p><a href="${listUrl}">${t.open}</a></p>`,
      footerHtml(t.footer),
    ].join("\n");
    const text = [
      removed(`"${row.item_name}"`, row.list_name),
      youBought(row.occasion_name),
      t.cancel,
      t.keep,
      `${t.open}: ${listUrl}`,
      t.footer,
    ].join("\n\n");
    return {
      to: row.email,
      subject: subject(row.item_name, row.list_name),
      html,
      text,
    };
  });
}

/**
 * Mails every buyer who hasn't heard yet (see sendClaimedNotices). `admin` is a client with the secret key.
 */
export function sendRemovalNotices(
  admin: SupabaseClient,
  siteUrl: string,
): Promise<{ sent: number; errors: string[] }> {
  return sendClaimedNotices<RemovalRow>(admin, {
    claim: "claim_removal_notices",
    rows: "removed items",
    build: (rows) => buildRemovalEmails(rows, siteUrl),
    release: (rows) => ["release_removal_notices", { item_ids: rows.map((row) => row.item_id) }],
  });
}

export const removalNotices: NoticeKind = { what: "removal notices", send: sendRemovalNotices };
