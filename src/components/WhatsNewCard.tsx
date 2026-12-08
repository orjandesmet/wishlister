import { createUniqueId, For, onMount, Show } from "solid-js";
import { locale, t } from "../lib/i18n.ts";
import type { WhatsNewEntry } from "../lib/whatsNew.ts";
import u from "../utilities.module.css";
import { Button } from "./Button.tsx";
import styles from "./WhatsNewCard.module.css";

export type WhatsNewCardProps = {
  /** Newest first. */
  entries: readonly WhatsNewEntry[];
  /** The full list from Settings: another title, and each change's date. */
  all?: boolean;
  /** Got it, Escape or the close button. */
  onClose: () => void;
};

/**
 * The changes since you last opened the app, in a dialog that opens by itself.
 * Also the full list behind the What's new button in Settings.
 */
export function WhatsNewCard(props: WhatsNewCardProps) {
  const titleId = createUniqueId();
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale(), { dateStyle: "long" }).format(new Date(`${iso}T12:00:00`));
  // oxlint-disable-next-line no-unassigned-vars
  let dialog: HTMLDialogElement | undefined;
  onMount(() => dialog?.showModal());
  return (
    <dialog
      ref={dialog}
      class={styles.dialog}
      aria-labelledby={titleId}
      // Escape and Got it both close the dialog, and land here.
      onClose={() => props.onClose()}
    >
      <form method="dialog" class={styles.body}>
        <div class={styles.header}>
          <h2 id={titleId} class={styles.title}>
            <span class={styles.sparkle} aria-hidden="true">
              ✨
            </span>{" "}
            {props.all ? t("whatsNew.allTitle") : t("whatsNew.title")}
          </h2>
          <Button
            type="submit"
            variant="link"
            size="small"
            class={styles.close}
            aria-label={t("whatsNew.close")}
          >
            ×
          </Button>
        </div>
        <Show when={!props.all}>
          <p class={u.muted}>{t("whatsNew.intro")}</p>
        </Show>
        <ul class={styles.entries}>
          <For each={props.entries}>
            {(entry) => (
              <li class={styles.entry}>
                <h3 class={styles.entryTitle}>{entry.title[locale()]}</h3>
                <Show when={props.all}>
                  <p class={`${u.muted} ${u.small}`}>
                    {[entry.version, date(entry.date)].filter(Boolean).join(" · ")}
                  </p>
                </Show>
                <p>{entry.text[locale()]}</p>
              </li>
            )}
          </For>
        </ul>
        {/* Focus starts on Got it, so Enter or Space closes it straight away. */}
        <Button type="submit" class={styles.ok} autofocus>
          {t("whatsNew.gotIt")}
        </Button>
      </form>
    </dialog>
  );
}
