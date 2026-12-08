import { describe, expect, it } from "vite-plus/test";
import type { ItemInput } from "./api/items.ts";
import type { GroupId, ItemId } from "./ids.ts";
import { canEditItem, suggestionInput } from "./suggestions.ts";

const id = "11111111-1111-1111-1111-111111111111" as ItemId;
const none = new Set<ItemId>();

describe("canEditItem", () => {
  it("lets a list's editors edit their own items, and nobody else", () => {
    const item = { id, suggested: false };
    expect(canEditItem(item, { canEdit: true, isOwnList: true, mine: none })).toBe(true);
    expect(canEditItem(item, { canEdit: false, isOwnList: false, mine: new Set([id]) })).toBe(
      false,
    );
  });

  it("lets the suggester and a child's parents edit a suggestion", () => {
    const item = { id, suggested: true };
    expect(canEditItem(item, { canEdit: false, isOwnList: false, mine: new Set([id]) })).toBe(true);
    expect(canEditItem(item, { canEdit: true, isOwnList: false, mine: none })).toBe(true);
    expect(canEditItem(item, { canEdit: false, isOwnList: false, mine: none })).toBe(false);
  });

  it("never lets the owner edit a suggestion", () => {
    const item = { id, suggested: true };
    expect(canEditItem(item, { canEdit: true, isOwnList: true, mine: none })).toBe(false);
  });
});

describe("suggestionInput", () => {
  it("shows in all groups, as a wish, without a wanted level", () => {
    const input: ItemInput = {
      name: "Kite",
      url: null,
      category: null,
      visible_in_all_groups: false,
      not_wanted: true,
      wantedLevel: 3,
      groupIds: ["g" as GroupId],
      price: null,
    };
    const result = suggestionInput(input);
    expect(result).toMatchObject({ visible_in_all_groups: true, not_wanted: false, groupIds: [] });
    expect("wantedLevel" in result).toBe(false);
  });
});
