import type { ProfileCollection, ProfileTab } from "../constants/profileTabs.ts";

export function getCollectionPath(userId: string, collection: ProfileCollection) {
  return `/profile/${userId}/${collection}`;
}

export function formatCollectionCount(tab: ProfileTab, count: number) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? tab.nouns.one : tab.nouns.other}`;
}

export function getAllLinkLabel(tab: ProfileTab, total: number) {
  return `All ${formatCollectionCount(tab, total)}`;
}

export function getAllPageTitle(tab: ProfileTab, name: string) {
  return `${tab.allTitlePrefix} ${name}`;
}

export function getEmptyState(tab: ProfileTab, isOwner: boolean, name: string) {
  if (isOwner) {
    return tab.ownerEmpty;
  }

  return { title: tab.visitorEmpty.title, text: `${name} ${tab.visitorEmpty.textAfterName}`, action: null };
}
