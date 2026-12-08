import type { Item, ItemInput } from "./api/items.ts";
import type { ItemId } from "./ids.ts";

/**
 * A suggestion (#191) shows in all groups, is a wish (never "please don't buy") and
 * has no wanted level of its own: the database refuses anything else.
 */
export function suggestionInput(input: ItemInput): ItemInput {
  const { wantedLevel: _, ...rest } = input;
  return { ...rest, visible_in_all_groups: true, not_wanted: false, groupIds: [] };
}

/**
 * Who may edit an item on a list: the list's editors edit their own items; a
 * suggestion only by the one who made it, or by a child's parents. The owner never
 * even sees a suggestion, but `isOwnList` keeps them out all the same.
 */
export function canEditItem(
  item: Pick<Item, "id" | "suggested">,
  list: { canEdit: boolean; isOwnList: boolean; mine: ReadonlySet<ItemId> },
): boolean {
  if (!item.suggested) return list.canEdit;
  if (list.isOwnList) return false;
  return list.canEdit || list.mine.has(item.id);
}
