import { Link } from "react-router";
import { PROFILE_TABS } from "../constants/profileTabs.ts";
import type { ProfileTab } from "../constants/profileTabs.ts";
import type { ProfileLists } from "../hooks/useProfile.ts";
import { getProfileTabPath } from "../utils/profileTabText.ts";

interface ProfileTabsProps {
  // The profile's id, or "edit" while it's being edited
  addressId: string;
  activeTab: ProfileTab;
  lists: ProfileLists;
}

// `replace`, so Back leaves the profile instead of going through the tabs again
export default function ProfileTabs({ addressId, activeTab, lists }: ProfileTabsProps) {
  return (
    <nav aria-label="Collections" className="profile-tabs">
      {PROFILE_TABS.map((tab) => (
        <Link
          key={tab.value}
          to={getProfileTabPath(addressId, tab.value)}
          replace
          aria-current={tab.value === activeTab.value ? "page" : undefined}
          className="profile-tab"
        >
          {tab.label}{" "}
          <span className="profile-tab-count">{lists[tab.value].length.toLocaleString("en-US")}</span>
        </Link>
      ))}
    </nav>
  );
}
