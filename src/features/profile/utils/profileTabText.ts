import { DEFAULT_PROFILE_TAB } from "../constants/profileTabs.ts";
import type { ProfileCollection, ProfileTab } from "../constants/profileTabs.ts";

// The first tab is the profile's own address. `userId`: "edit" while its owner is writing.
export function getProfileTabPath(userId: string, collection: ProfileCollection) {
  return collection === DEFAULT_PROFILE_TAB ? `/profile/${userId}` : `/profile/${userId}/${collection}`;
}

export function getProfileTitle(tab: ProfileTab, name: string) {
  return tab.value === DEFAULT_PROFILE_TAB ? name : `${tab.label} · ${name}`;
}

export function getEmptyState(tab: ProfileTab, isOwner: boolean, name: string) {
  if (isOwner) {
    return tab.ownerEmpty;
  }

  return { title: tab.visitorEmpty.title, text: `${name} ${tab.visitorEmpty.textAfterName}`, action: null };
}
