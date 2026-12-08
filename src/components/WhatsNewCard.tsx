import { createUniqueId, For, onMount, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import { locale, t } from "../lib/i18n.ts";
import { groupByVersion, type WhatsNewEntry } from "../lib/whatsNew.ts";
import u from "../utilities.module.css";
import { Button } from "./Button.tsx";
import styles from "./WhatsNewCard.module.css";

export type WhatsNewCardProps = {
  /** Newest first. */
  entries: readonly WhatsNewEntry[];
  /** The full list from Settings: another title, grouped by version. */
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
  const appVersion = import.meta.env.VITE_APP_VERSION;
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
        <div class={styles.entries}>
          <For
            each={
              props.all ? groupByVersion(props.entries, appVersion) : [{ entries: props.entries }]
            }
          >
            {(group) => (
              <section class={styles.group}>
                <Show when={props.all}>
                  <h3 class={styles.version}>
                    {"version" in group && group.version
                      ? t("account.version", { version: group.version })
                      : t("whatsNew.upcoming")}
                  </h3>
                </Show>
                <ul class={styles.list}>
                  <For each={group.entries}>
                    {(entry) => (
                      <li class={styles.entry}>
                        {/* Under the version headings in the full list, one level deeper. */}
                        <Dynamic component={props.all ? "h4" : "h3"} class={styles.entryTitle}>
                          {entry.title[locale()]}
                        </Dynamic>
                        <p>{entry.text[locale()]}</p>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            )}
          </For>
        </div>
        {/* Focus starts on Got it, so Enter or Space closes it straight away. */}
        <Button type="submit" class={styles.ok} autofocus>
          {t("whatsNew.gotIt")}
        </Button>
      </form>
    </dialog>
  );
}
