import { createSignal, For } from "solid-js";
import { createStore } from "solid-js/store";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import type { Item } from "../lib/api/items.ts";
import type { GroupId, ItemId, OccasionId, ProfileId } from "../lib/ids.ts";
import { animateMoves } from "../lib/animateMoves.ts";
import { createListSections, holdMs } from "../lib/createListSections.ts";
import { burstMoneyForTap } from "../lib/moneyBurst.ts";
import { ItemCard } from "./ItemCard.tsx";
import { ItemQuestions } from "./ItemQuestions.tsx";
import {
  bellPicture,
  bikePicture,
  bonsaiPicture,
  brokenPicture,
  helmetPicture,
  scarfPicture,
} from "../stories/samplePictures.ts";
import u from "../utilities.module.css";

const meta = {
  title: "Wishlist/ItemCard",
  component: ItemCard,
  // A card is an <li>, so each story puts it in the same list the page uses.
  decorators: [
    (Story) => (
      <ul class={`${u.list} ${u.cards}`}>
        <Story />
      </ul>
    ),
  ],
  args: {
    item: {
      id: "item-1" as ItemId,
      profile_id: "profile-1" as ProfileId,
      name: "LEGO Botanical bonsai tree",
      url: "https://www.lego.com/en-be/product/bonsai-tree-10281",
      category: "Toys",
      description: null,
      visible_in_all_groups: true,
      not_wanted: false,
      wanted_level: 1,
      item_groups: [],
      price: 49.99,
      price_currency: "EUR",
      image_url: null,
      item_pictures: [],
      removed_at: null,
      suggested: false,
    },
    purchase: "available",
    canEdit: false,
    groupNames: [],
    onBuy: fn(),
    onUndo: fn(),
    onChangeWant: fn(),
    onRemove: fn(),
  },
  argTypes: {
    purchase: { control: "inline-radio", options: ["hidden", "available", "mine", "someone"] },
  },
} satisfies Meta<typeof ItemCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Someone else's list, nobody bought it yet. */
export const Available: Story = {};

/** Suggested by someone else (#191). Its owner never sees it; nobody learns who suggested it. */
export const Suggested: Story = { args: { item: { ...meta.args.item, suggested: true } } };

/** A suggestion you made yourself: Edit and Remove, but no hearts to change. */
export const YourSuggestion: Story = {
  args: { item: { ...meta.args.item, suggested: true }, canEdit: true },
};

/** Someone bought a suggestion: the suggester sees that, not who. */
export const SuggestionBought: Story = {
  args: { item: { ...meta.args.item, suggested: true }, canEdit: true, purchase: "someone" },
};

/**
 * Tap "I bought this" to see the 💸 fly (only from €50, never with reduced motion),
 * and Undo to try again.
 */
export const BuyAnimation: Story = {
  args: { item: { ...meta.args.item, price: 59.99 } },
  render: (args) => {
    const [purchase, setPurchase] = createSignal(args.purchase);
    return (
      <ItemCard
        {...args}
        purchase={purchase()}
        onBuy={() => {
          setPurchase("mine");
          burstMoneyForTap(args.item.id, args.item.price, args.item.price_currency);
        }}
        onUndo={() => setPurchase("available")}
      />
    );
  },
};

export const BoughtByYou: Story = { args: { purchase: "mine" } };

/**
 * With "Show delivery status on item cards" on (Settings): the pill ends in a red Undo, and the
 * Delivered tick follows. Narrower than about 340px, both turn into icons.
 */
export const BoughtWithDeliveryTick: Story = {
  args: { purchase: "mine", delivered: false, onDelivered: fn() },
  render: (args) => {
    const [delivered, setDelivered] = createSignal(args.delivered ?? false);
    return (
      <ItemCard
        {...args}
        delivered={delivered()}
        onDelivered={(on) => {
          setDelivered(on);
          args.onDelivered?.(on);
        }}
      />
    );
  },
  play: async ({ canvasElement, args }) => {
    const box = within(canvasElement).getByRole("checkbox", { name: /Delivered/ });
    await userEvent.click(box);
    await expect(args.onDelivered).toHaveBeenCalledWith(true);
    await expect(box).toBeChecked();
  },
};

export const DeliveredForAnOccasion: Story = {
  ...BoughtWithDeliveryTick,
  args: {
    purchase: "mine",
    boughtFor: "Christmas 2026",
    delivered: true,
    onDelivered: fn(),
  },
  play: undefined,
};

export const BoughtByYouForAnOccasion: Story = {
  args: { purchase: "mine", boughtFor: "Christmas 2026" },
};

/** After "I bought this", when the item can be for more than one occasion. */
export const ChoosingAnOccasion: Story = {
  args: {
    occasionChoices: [
      {
        id: "occasion-1" as OccasionId,
        group_id: "group-1" as GroupId,
        name: "Sinterklaas 2026",
        date: "2026-12-06",
      },
      {
        id: "occasion-2" as OccasionId,
        group_id: "group-1" as GroupId,
        name: "Christmas 2026",
        date: "2026-12-25",
      },
    ],
    onPickOccasion: fn(),
    onCancelPick: fn(),
  },
};

export const CompactBoughtWithDeliveryTick: Story = {
  ...BoughtWithDeliveryTick,
  args: { ...BoughtWithDeliveryTick.args, compact: true },
  play: undefined,
};

export const BoughtBySomeoneElse: Story = { args: { purchase: "someone" } };

/** The owner took it off their list after you bought it: they don't know, and you got an email. */
export const RemovedAfterYouBoughtIt: Story = {
  args: { purchase: "mine", item: { ...meta.args.item, removed_at: "2026-10-25T09:00:00Z" } },
};

/** Taken off the list after someone else bought it: it stays so nobody buys it twice. */
export const RemovedAfterSomeoneBoughtIt: Story = {
  args: { purchase: "someone", item: { ...meta.args.item, removed_at: "2026-10-25T09:00:00Z" } },
};

/** Your own list: you can edit, and never see who bought what. */
export const OwnList: Story = { args: { purchase: "hidden", canEdit: true } };

export const OnlyInSomeGroups: Story = {
  args: {
    purchase: "hidden",
    canEdit: true,
    item: { ...meta.args.item, visible_in_all_groups: false },
    groupNames: ["Family", "Book club"],
  },
};

/** In no group at all: only you see it, and it says so. */
export const NotShared: Story = {
  args: {
    purchase: "hidden",
    canEdit: true,
    item: { ...meta.args.item, visible_in_all_groups: false },
    groupNames: [],
  },
};

export const NameOnly: Story = {
  args: {
    item: {
      ...meta.args.item,
      name: "Warm socks",
      url: null,
      category: null,
      price: null,
      price_currency: null,
    },
  },
};

/** A price in another currency also shows roughly what it is in yours (EUR by default). */
export const ForeignPrice: Story = {
  args: { item: { ...meta.args.item, price: 59.99, price_currency: "USD" } },
};

/**
 * The linked page's picture, on the right of the name and price. Screen readers skip it:
 * the name says it all.
 */
export const WithPicture: Story = {
  args: { item: { ...meta.args.item, image_url: bonsaiPicture } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByText(args.item.name, { selector: "strong" }).getBoundingClientRect();
    const picture = canvas.getByRole("button", { name: /view picture/i }).getBoundingClientRect();
    await expect(picture.left).toBeGreaterThanOrEqual(name.right);
  },
};

/** Tapping the picture opens it bigger; Close (or Escape, or tapping outside) brings you back. */
export const PictureOpened: Story = {
  args: WithPicture.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /view picture/i }));
    await expect(canvas.getByRole("dialog")).toBeVisible();
  },
};

/** A picture that isn't square is shown whole. */
export const WithWidePicture: Story = {
  args: {
    item: { ...meta.args.item, name: "Merino scarf, grey", price: 35, image_url: scarfPicture },
  },
};

/** A picture that can't be loaded is left out, instead of a broken-image icon. */
export const PictureCantLoad: Story = {
  args: { item: { ...meta.args.item, image_url: brokenPicture } },
};

/** Own pictures (#95) come first; the number on the thumbnail says how many there are. */
export const WithSeveralPictures: Story = {
  args: {
    item: {
      ...meta.args.item,
      image_url: bonsaiPicture,
      item_pictures: [{ id: "p1", path: null, url: scarfPicture, position: 0 }],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /view 2 pictures/i }));
    await expect(canvas.getAllByRole("img", { name: /picture \d of 2/i })).toHaveLength(2);
  },
};

/**
 * The most an item can have: 5 own pictures (uploaded or linked) and the link's picture
 * after them. Opened, the dialog shows all 6 in order.
 */
export const WithManyPictures: Story = {
  args: {
    item: {
      ...meta.args.item,
      name: "Kids' bike, 20 inch",
      price: 229,
      category: "Sports",
      url: "https://www.example.com/kids-bike",
      image_url: bonsaiPicture,
      item_pictures: [bikePicture, bellPicture, helmetPicture, scarfPicture, bikePicture].map(
        (url, position) => ({
          id: `p${position}`,
          path: null,
          url: `${url}#${position}`,
          position,
        }),
      ),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /view 6 pictures/i }));
    await expect(canvas.getAllByRole("img", { name: /picture \d of 6/i })).toHaveLength(6);
  },
};

export const PictureOnYourOwnList: Story = {
  args: { ...WithPicture.args, purchase: "hidden", canEdit: true },
};

export const LongNameWithPicture: Story = {
  args: {
    item: {
      ...meta.args.item,
      name: "A very long wish name that keeps going to see how the card wraps on a small phone",
      image_url: bonsaiPicture,
    },
  },
};

export const LongNameAndUrl: Story = {
  args: {
    item: {
      ...meta.args.item,
      name: "A very long wish name that keeps going to see how the card wraps on a small phone",
      url: "https://www.example.com/a/very/long/link/that/should/be/cut/off/with/an/ellipsis?ref=wishlist",
    },
  },
};

/** Picking items for a bulk edit: tap the card to tick it. */
export const Selecting: Story = {
  args: {
    purchase: "hidden",
    canEdit: true,
    selecting: true,
    selected: false,
    onToggleSelect: fn(),
  },
};

export const Selected: Story = {
  args: { ...Selecting.args, selected: true },
};

/** The checkbox stays on the left and the picture on the right, so boxes line up with cards without one. */
export const SelectingWithPicture: Story = {
  args: { ...Selecting.args, item: { ...meta.args.item, image_url: bonsaiPicture } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    // Tapping anywhere on the card ticks the box, which is named after the item.
    await userEvent.click(canvas.getByText(args.item.name));
    await expect(args.onToggleSelect).toHaveBeenCalledOnce();
    await expect(canvas.getByRole("checkbox", { name: args.item.name })).toBeChecked();
  },
};

/** "I really want this": one heart. */
export const ReallyWanted: Story = { args: { item: { ...meta.args.item, wanted_level: 2 } } };

/** "I really, really, REALLY want this": three hearts. */
export const ReallyReallyWanted: Story = { args: { item: { ...meta.args.item, wanted_level: 3 } } };

/** Your own list, really, really, REALLY wanted. */
export const ReallyReallyWantedOnYourOwnList: Story = {
  args: { ...OwnList.args, item: { ...meta.args.item, wanted_level: 3 } },
};

/** On your own list the want level is a button: each tap goes to the next level. */
export const WantedLevelOnYourOwnList: Story = {
  args: OwnList.args,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /I want this/ }));
    await expect(args.onChangeWant).toHaveBeenCalledOnce();
  },
};

/** "Please don't buy": shown apart, and nobody can buy it. */
export const NotWanted: Story = {
  args: {
    purchase: "hidden",
    item: { ...meta.args.item, name: "More mugs", url: null, category: null, not_wanted: true },
  },
};

export const NotWantedOnYourOwnList: Story = {
  args: { ...NotWanted.args, canEdit: true },
};

/** A short description shows as it is, under the name. */
export const WithShortDescription: Story = {
  args: {
    item: { ...meta.args.item, description: "The **small** one, for on the windowsill." },
  },
};

const longDescription = `Any of these is fine:

- the *cherry blossom* one
- the **classic** green one, see https://www.lego.com/en-be/product/bonsai-tree-10281
- [the orchid](https://www.lego.com/en-be/product/orchid-10311), if the bonsai is sold out

Not the big one, that won't fit.`;

/**
 * A longer one starts as two lines of plain text. "Show more" opens the real thing,
 * with its list and links; screen readers hear whether it's open.
 */
export const WithLongDescription: Story = {
  args: { item: { ...meta.args.item, description: longDescription } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const more = canvas.getByRole("button", { name: /show more/i });
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByRole("link", { name: "the orchid" })).toBeNull();
    await userEvent.click(more);
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByRole("link", { name: "the orchid" })).toBeVisible();
  },
};

/** Typed HTML is shown as text, and unsafe links stay text too. */
export const DescriptionWithHtml: Story = {
  args: {
    item: {
      ...meta.args.item,
      description: '<img src=x onerror="alert(1)"> and [a trick](javascript:alert(1))',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/<img src=x/)).toBeVisible();
    await expect(canvas.queryByRole("link", { name: "a trick" })).toBeNull();
  },
};

/** "Please don't buy" entries can say why. */
export const NotWantedWithDescription: Story = {
  args: {
    purchase: "hidden",
    item: {
      ...meta.args.item,
      name: "More mugs",
      url: null,
      category: null,
      not_wanted: true,
      description: "We have *more than enough* already.",
    },
  },
};

const compactItem: Item = {
  ...meta.args.item,
  wanted_level: 3,
  image_url: bonsaiPicture,
  description: "The **10281** set, not the smaller one.",
};

/**
 * Compact: hearts beside the name, the picture and shop as icons, no category or
 * description. Details opens the full card, Less folds it again.
 */
export const Compact: Story = {
  args: { compact: true, item: compactItem },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.queryByText("Toys")).toBeNull();
    await expect(card.queryByText("lego.com")).toBeNull();
    await expect(card.getByRole("link", { name: /Open the shop page/ })).toBeVisible();
    const details = card.getByRole("button", { name: /Details/ });
    await expect(details).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(details);
    await expect(card.getByText("Toys")).toBeVisible();
    await expect(card.getByText("lego.com")).toBeVisible();
    const less = card.getByRole("button", { name: /Less/ });
    await expect(less).toHaveAttribute("aria-expanded", "true");
    await expect(less).toHaveFocus();
  },
};

/** Compact, with "Ask a question" and a smaller "I bought this" on one line. */
export const CompactWithQuestions: Story = {
  args: {
    compact: true,
    item: compactItem,
    questions: (
      <ItemQuestions
        itemName={compactItem.name}
        questions={[]}
        canAsk
        canAnswer={false}
        bought={false}
        busy={false}
        onAsk={async () => true}
        onAnswer={async () => true}
      />
    ),
  },
};

export const CompactBoughtBySomeoneElse: Story = {
  args: { compact: true, item: compactItem, purchase: "someone" },
};

export const CompactOnYourOwnList: Story = {
  args: { compact: true, item: compactItem, purchase: "hidden", canEdit: true },
};

export const CompactNameOnly: Story = {
  args: {
    compact: true,
    item: { ...meta.args.item, url: null, category: null, price: null, price_currency: null },
  },
};

/**
 * Someone else's list with only a name: Details keeps its row of its own, so "Ask a question"
 * and "I bought this" sit below it like on every other card, the purchase at the end.
 */
export const CompactNameOnlyWithQuestions: Story = {
  args: {
    ...CompactNameOnly.args,
    questions: CompactWithQuestions.args!.questions,
  },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    const details = card.getByRole("button", { name: /Details/ });
    const buy = card.getByRole("button", { name: /I bought this/ });
    await expect(details.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      buy.getBoundingClientRect().top,
    );
  },
};

/** Nothing for the compact row: Details sits beside Edit and Remove instead of on a row of its own. */
export const CompactNameOnlyOnYourOwnList: Story = {
  args: {
    compact: true,
    item: { ...meta.args.item, url: null, category: null, price: null, price_currency: null },
    purchase: "hidden",
    canEdit: true,
  },
};

/** No price: the shop icon starts the row, lined up with Edit above it. */
export const CompactLinkOnlyOnYourOwnList: Story = {
  args: {
    compact: true,
    item: { ...meta.args.item, category: null, price: null, price_currency: null },
    purchase: "hidden",
    canEdit: true,
  },
};

export const CompactNotWanted: Story = {
  args: { compact: true, item: { ...meta.args.item, not_wanted: true } },
};

export const CompactSelecting: Story = {
  args: { compact: true, item: compactItem, purchase: "hidden", canEdit: true, selecting: true },
};

/**
 * Your own list in compact view, with Details open: tapping the hearts changes the level and
 * the card stays open, with focus on the button.
 */
export const CompactChangingWantedLevel: Story = {
  args: { compact: true, item: compactItem, purchase: "hidden", canEdit: true },
  render: (args) => {
    const [level, setLevel] = createSignal(args.item.wanted_level);
    return (
      <ItemCard
        {...args}
        item={{ ...args.item, wanted_level: level() }}
        onChangeWant={() => setLevel((was) => (was === 3 ? 1 : ((was + 1) as 2 | 3)))}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    await userEvent.click(card.getByRole("button", { name: /Details/ }));
    const hearts = card.getByRole("button", { name: /Change how much/ });
    await userEvent.click(hearts);
    await expect(card.getByRole("button", { name: /Less/ })).toBeVisible();
    await expect(card.getByRole("button", { name: /Change how much/ })).toHaveFocus();
  },
};

const levelItem = (id: string, name: string, wanted_level: Item["wanted_level"]): Item => ({
  ...meta.args.item,
  id: id as ItemId,
  name,
  category: null,
  url: null,
  price: null,
  price_currency: null,
  wanted_level,
});

/**
 * A list sorted "most wanted first". Tap the hearts on Bike helmet a few times: the card
 * stays where it is for a moment, so you can tap again, then slides to its new place
 * (it just jumps with reduced motion).
 */
export const ReorderAfterWantedLevel: Story = {
  args: { purchase: "hidden", canEdit: true },
  render: (args) => {
    // A store, like the page's items: a changed level keeps the same item, so the same card.
    const [items, setItems] = createStore([
      levelItem("bonsai", "LEGO Botanical bonsai tree", 3),
      levelItem("scarf", "Wool scarf", 2),
      levelItem("helmet", "Bike helmet", 1),
    ]);
    // The cards' list is the story's own <ul> (see the decorator above).
    const root = () => document.querySelector<HTMLElement>("[data-item-id]")?.parentElement;
    const list = createListSections(
      () => items,
      () => undefined,
      (apply) => animateMoves(root() ?? undefined, apply),
    );
    list.chooseOrder("wanted");
    const changeWant = (item: Item) => {
      list.holdPlace(item);
      const level = item.wanted_level === 3 ? 1 : ((item.wanted_level + 1) as 2 | 3);
      setItems((other) => other.id === item.id, "wanted_level", level);
    };
    return (
      <For each={list.itemsIn(null)}>
        {(item) => (
          <ItemCard
            {...args}
            data-item-id={item.id}
            item={item}
            onChangeWant={() => changeWant(item)}
          />
        )}
      </For>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const names = () =>
      [...canvasElement.querySelectorAll<HTMLElement>("[data-item-id]")].map(
        (card) => card.dataset.itemId,
      );
    const helmet = () =>
      canvas.getByRole("button", { name: /Change how much you want Bike helmet/ });
    await userEvent.click(helmet());
    await userEvent.click(helmet());
    // Still last while the taps may go on.
    await expect(names()).toEqual(["bonsai", "scarf", "helmet"]);
    // Now wanted as much as the bonsai, so after it (items wanted just as much keep their order).
    await waitFor(() => expect(names()).toEqual(["bonsai", "helmet", "scarf"]), {
      timeout: holdMs + 1000,
    });
    await expect(helmet()).toHaveFocus();
  },
};
