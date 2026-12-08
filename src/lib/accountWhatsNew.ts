import type { User } from "@supabase/supabase-js";
import { createEffect, createMemo, createSignal, onCleanup, type Accessor } from "solid-js";
import { isReleaseTag } from "./appVersion.ts";
import { supabase } from "./supabase.ts";
import {
  BASELINE_VERSION,
  chooseShow,
  unseenEntries,
  type WhatsNewEntry,
  type WhatsNewShow,
} from "./whatsNew.ts";

/**
 * What's new for the signed-in account (#194): which entries to show, and remembering
 * the last version they've seen. That's kept in the account's user metadata
 * (`whats_new_seen`), so it shows once per person, not once per device.
 *
 * Accounts made by an invite carry `whats_new_new_account` (send-invite sets it): they
 * start at the version they first open, so a new account sees nothing.
 */
export function createAccountWhatsNew(
  user: Accessor<User | undefined>,
  entries: readonly WhatsNewEntry[],
  appVersion: string | undefined = import.meta.env.VITE_APP_VERSION || undefined,
) {
  const preview = readPreview(entries, appVersion);
  // Dev and deploy previews have no release to save on the account, so what was closed
  // is kept for this tab instead; otherwise every reload would show it again.
  const remembersInTab = !preview && !isReleaseTag(appVersion);
  // Closed in this visit: hidden at once, before the account has saved anything.
  const [closedNow, setClosedNow] = createSignal<ReadonlySet<string>>(
    new Set(remembersInTab ? readClosedInTab() : []),
  );
  const meta = () => user()?.user_metadata ?? {};
  const isNewAccount = () => !meta().whats_new_seen && meta().whats_new_new_account === true;

  const unseen = () => {
    if (preview) return preview;
    if (!user() || isNewAccount()) return [];
    return unseenEntries(entries, meta().whats_new_seen, appVersion);
  };

  const show = createMemo<WhatsNewShow | undefined>(
    () => chooseShow(unseen().filter((entry) => !closedNow().has(entry.id))),
    undefined,
    // The same entries again (a refreshed session, say) keep the card or tooltip as it is.
    { equals: (a, b) => showKey(a) === showKey(b) },
  );

  // Only a build of a release tag has a version to save: dev and deploy previews save nothing.
  const saveSeen = () => {
    if (preview || !isReleaseTag(appVersion) || meta().whats_new_seen === appVersion) return;
    // If saving fails, they see it once more next time; nothing to tell them.
    void supabase.auth.updateUser({ data: { whats_new_seen: appVersion } }).catch(() => {});
  };

  // A new account starts here. Waits a tick: this can run inside Supabase's auth
  // callback, which can't make auth calls itself.
  createEffect(() => {
    if (!preview && isNewAccount()) setTimeout(saveSeen);
  });

  const close = (shown: readonly WhatsNewEntry[]) => {
    setClosedNow((prev) => new Set([...prev, ...shown.map((entry) => entry.id)]));
    if (remembersInTab) saveClosedInTab([...closedNow()]);
    // Saved once everything is closed: a second tooltip may still wait for its page.
    if (!show()) saveSeen();
  };

  return { show, close };
}

const closedKey = "whatsNewClosed";

function readClosedInTab(): string[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(closedKey) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function saveClosedInTab(ids: string[]) {
  try {
    sessionStorage.setItem(closedKey, JSON.stringify(ids));
  } catch {
    // Storage blocked: it shows again after a reload, that's all.
  }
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
function readPreview(
  entries: readonly WhatsNewEntry[],
  appVersion: string | undefined,
): WhatsNewEntry[] | undefined {
  if (typeof location === "undefined") return undefined;
  const allowed = import.meta.env.DEV || location.hostname.startsWith("deploy-preview-");
  const id = new URL(location.href).searchParams.get("whatsNew");
  if (!allowed || id === null) return undefined;
  return id
    ? entries.filter((entry) => entry.id === id)
    : unseenEntries(entries, BASELINE_VERSION, appVersion);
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
