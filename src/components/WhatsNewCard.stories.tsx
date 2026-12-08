import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { fn } from "storybook/test";
import { whatsNew } from "../whatsNew.ts";
import { sortEntries, type WhatsNewEntry } from "../lib/whatsNew.ts";
import { WhatsNewCard } from "./WhatsNewCard.tsx";

const suggestions: WhatsNewEntry = {
  id: "story-suggestions",
  version: "next",
  display: "card",
  title: { en: "Suggest gifts", nl: "Stel cadeaus voor" },
  text: {
    en: "Add a suggestion to someone else's list. They never see it, but everyone else can buy it.",
    nl: "Zet een suggestie op de lijst van iemand anders. Die persoon ziet ze nooit, maar alle anderen kunnen ze kopen.",
  },
};

const meta = {
  title: "App/WhatsNewCard",
  component: WhatsNewCard,
  args: { entries: [suggestions, whatsNew[0]], onClose: fn() },
} satisfies Meta<typeof WhatsNewCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opens by itself after an update with a bigger change, or when several changes piled up. */
export const AfterAnUpdate: Story = {};

/** One bigger change. */
export const OneChange: Story = { args: { entries: [suggestions] } };

/** The What's new button in Settings: every change so far, with its version. Only the list scrolls. */
export const AllChanges: Story = {
  args: { all: true, entries: sortEntries(whatsNew, undefined) },
};
