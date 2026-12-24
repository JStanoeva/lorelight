import { DEFAULT_PROFILE_TAB, PROFILE_TABS } from "../constants/profileTabs.ts";
import type { ProfileCollection } from "../constants/profileTabs.ts";

const FALLBACK_TAB = PROFILE_TABS.find((tab) => tab.value === DEFAULT_PROFILE_TAB) ?? PROFILE_TABS[0];

export function isProfileCollection(value: string | undefined): value is ProfileCollection {
  return PROFILE_TABS.some((tab) => tab.value === value);
}

export function getProfileTab(value: string | null) {
  return PROFILE_TABS.find((tab) => tab.value === value) ?? FALLBACK_TAB;
}
