import { getMyGroups, getGroup, type Group } from "./api/groups.ts";
import { getItems, getMySuggestions } from "./api/items.ts";
import { getFollowUntil } from "./api/follows.ts";
import { getOccasions, getUpcomingOccasions } from "./api/occasions.ts";
import { getProfileDetails } from "./api/profiles.ts";
import { getPurchases } from "./api/purchases.ts";
import { getQuestions } from "./api/questions.ts";
import { getDrawnPeople, getSecretSantaOccasionIds, getSecretSantas } from "./api/secretSanta.ts";
import { cached } from "./cache.ts";
import type { GroupId, OccasionId, ProfileId } from "./ids.ts";
import type { IsoDate } from "./occasions.ts";

// The API calls behind the pages people switch between, remembered (see cache.ts).

/** Your groups and everyone in them. Takes `true`: there's nothing to tell them apart by. */
export const loadMyGroups = cached<true, Group[]>("groups", () => getMyGroups());
/** Occasions on the groups overview. They're an extra there, so a failure means none. */
export const loadUpcomingOccasions = cached("upcomingOccasions", (from: IsoDate) =>
  getUpcomingOccasions(from).catch(() => []),
);
export const loadGroup = cached("group", (groupId: GroupId) => getGroup(groupId));
export const loadGroupOccasions = cached("groupOccasions", (groupId: GroupId) =>
  getOccasions(groupId),
);
export const loadProfileDetails = cached("profile", (profileId: ProfileId) =>
  getProfileDetails(profileId),
);
export const loadItems = cached("items", (profileId: ProfileId) => getItems(profileId));
/** The suggestions on someone else's list that you made. Without them you only can't edit them. */
export const loadMySuggestions = cached("mySuggestions", (profileId: ProfileId) =>
  getMySuggestions(profileId).catch(() => []),
);
/** By the list's item ids, in the order the list has them. */
export const loadPurchases = cached("purchases", getPurchases);
/** Questions on a list's items, by the list's item ids. */
export const loadQuestions = cached("questions", getQuestions);
export const loadFollowUntil = cached("followUntil", (listId: ProfileId) => getFollowUntil(listId));
/** A group's Secret Santa draws, as you see them. */
export const loadSecretSantas = cached("secretSantas", (groupId: GroupId) =>
  getSecretSantas(groupId),
);
/** The people you drew in a Secret Santa that hasn't ended. Takes `true`, like loadMyGroups. */
export const loadDrawnPeople = cached<true, Awaited<ReturnType<typeof getDrawnPeople>>>(
  "drawnPeople",
  () => getDrawnPeople(),
);
/** The occasions of your groups that have a Secret Santa. Takes `true`, like loadMyGroups. */
export const loadSecretSantaOccasionIds = cached<true, OccasionId[]>("secretSantaOccasions", () =>
  getSecretSantaOccasionIds(),
);
