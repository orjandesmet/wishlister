import type { User } from "@supabase/supabase-js";
import { createMemo, createSignal, onCleanup, type Accessor } from "solid-js";
import { supabase } from "./supabase.ts";
import {
  chooseShow,
  markSeen,
  seenIds,
  SEEN_UP_TO,
  unseenEntries,
  type WhatsNewEntry,
  type WhatsNewShow,
} from "./whatsNew.ts";

/**
 * What's new for the signed-in account (#194): which entries to show, and remembering
 * the ones they've closed. The ids are kept in the account's user metadata
 * (`whats_new_seen`), so it shows once per person, not once per device.
 */
export function createAccountWhatsNew(
  user: Accessor<User | undefined>,
  entries: readonly WhatsNewEntry[],
) {
  const preview = readPreview(entries);
  // Closed in this visit: hidden at once, before the account has saved it.
  const [closedNow, setClosedNow] = createSignal<string[]>([]);
  const seen = () => [...seenIds(user()?.user_metadata.whats_new_seen), ...closedNow()];

  const show = createMemo<WhatsNewShow | undefined>(
    () => {
      if (preview) return chooseShow(preview.filter((entry) => !closedNow().includes(entry.id)));
      return chooseShow(unseenEntries(entries, seen(), user()?.created_at));
      // The same entries again (a refreshed session, say) keep the card or tooltip as it is.
    },
    undefined,
    { equals: (a, b) => showKey(a) === showKey(b) },
  );

  const close = (shown: readonly WhatsNewEntry[]) => {
    const next = markSeen(seen(), shown);
    setClosedNow(next);
    if (preview) return;
    // If saving fails, they see it once more next time; nothing to tell them.
    void supabase.auth.updateUser({ data: { whats_new_seen: next } }).catch(() => {});
  };

  return { show, close };
}

function showKey(show: WhatsNewShow | undefined): string {
  if (!show) return "";
  const ids = show.kind === "card" ? show.entries.map((entry) => entry.id) : [show.entry.id];
  return `${show.kind}:${ids.join(",")}`;
}

/**
 * `?whatsNew` shows everything after v1.1.2 as unseen, `?whatsNew=<id>` just that entry.
 * Only on dev and deploy previews, like the theme preview; nothing gets saved.
 */
function readPreview(entries: readonly WhatsNewEntry[]): WhatsNewEntry[] | undefined {
  if (typeof location === "undefined") return undefined;
  const allowed = import.meta.env.DEV || location.hostname.startsWith("deploy-preview-");
  const id = new URL(location.href).searchParams.get("whatsNew");
  if (!allowed || id === null) return undefined;
  return id
    ? entries.filter((entry) => entry.id === id)
    : entries.filter((entry) => entry.date > SEEN_UP_TO);
}

/**
 * The visible element with `data-whats-new="<name>"`, followed as pages change, or
 * undefined while there is none. It gets the anchor-name the tooltip sits against.
 */
export function watchTarget(name: string, anchor: string) {
  const [target, setTarget] = createSignal<HTMLElement>();
  let frame = 0;
  const look = () => {
    frame = 0;
    const found = [
      ...document.querySelectorAll<HTMLElement>(`[data-whats-new="${CSS.escape(name)}"]`),
    ].find((el) => el.getClientRects().length > 0);
    if (found === target()) return;
    target()?.style.removeProperty("anchor-name");
    found?.style.setProperty("anchor-name", anchor);
    setTarget(found);
  };
  const observer = new MutationObserver(() => {
    frame ||= requestAnimationFrame(look);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  look();
  onCleanup(() => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    target()?.style.removeProperty("anchor-name");
  });
  return target;
}
