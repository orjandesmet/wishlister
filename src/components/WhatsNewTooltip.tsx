import { createUniqueId, onCleanup, onMount } from "solid-js";
import { locale, t } from "../lib/i18n.ts";
import type { WhatsNewEntry } from "../lib/whatsNew.ts";
import { Button } from "./Button.tsx";
import styles from "./WhatsNewTooltip.module.css";

export type WhatsNewTooltipProps = {
  entry: WhatsNewEntry;
  /** The anchor-name (a --dashed name) the new element carries. */
  anchor: string;
  /** Above the element when it sits low on the screen (the tab bar), below it otherwise. */
  placement: "above" | "below";
  /** Got it, the close button or Escape. */
  onDismiss: () => void;
};

/**
 * A small change, pointed out on the element it's about. It floats over the page
 * without taking focus, so it never gets in the way; Escape closes it too.
 */
export function WhatsNewTooltip(props: WhatsNewTooltipProps) {
  const titleId = createUniqueId();
  // oxlint-disable-next-line no-unassigned-vars
  let tip: HTMLElement | undefined;
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") props.onDismiss();
  };
  onMount(() => {
    // Manual: a tap elsewhere on the page doesn't close it, only Got it or Escape.
    tip?.showPopover?.();
    document.addEventListener("keydown", onKey);
  });
  onCleanup(() => document.removeEventListener("keydown", onKey));
  return (
    <aside
      ref={tip}
      popover="manual"
      class={`${styles.tooltip} ${styles[props.placement]}`}
      style={{ "--tip-anchor": props.anchor }}
      aria-labelledby={titleId}
    >
      <div class={styles.header}>
        <span class={styles.badge}>{t("whatsNew.newBadge")}</span>
        <strong id={titleId}>{props.entry.title[locale()]}</strong>
      </div>
      <p>{props.entry.text[locale()]}</p>
      <Button size="small" class={styles.ok} onClick={() => props.onDismiss()}>
        {t("whatsNew.gotIt")}
      </Button>
    </aside>
  );
}
