import { Link } from "react-router";
import { RECENT_COUNT } from "../constants/profileTabs.ts";
import type { ProfileTab } from "../constants/profileTabs.ts";
import type { ProfileItem } from "../hooks/useProfile.ts";
import type { Profile } from "../services/profileService.ts";
import { getAllLinkLabel, getCollectionPath } from "../utils/profileTabText.ts";
import { getRecent } from "../utils/profileStats.ts";
import ProfileCollectionGrid from "./ProfileCollectionGrid.tsx";
import ProfileEmptyState from "./ProfileEmptyState.tsx";

interface ProfileTabPanelProps {
  id: string;
  labelledBy: string;
  isHidden: boolean;
  tab: ProfileTab;
  items: ProfileItem[];
  profile: Profile;
  isOwner: boolean;
}

// Every panel is rendered (the others hidden), so each tab's aria-controls finds its element.
// tabIndex 0, as the tabs pattern asks when a panel may not start with anything focusable.
export default function ProfileTabPanel({
  id,
  labelledBy,
  isHidden,
  tab,
  items,
  profile,
  isOwner,
}: ProfileTabPanelProps) {
  const total = items.length;
  const hasMore = total > RECENT_COUNT;

  return (
    <div role="tabpanel" id={id} aria-labelledby={labelledBy} hidden={isHidden} tabIndex={0} className="profile-panel">
      {total === 0 ? (
        <ProfileEmptyState tab={tab} isOwner={isOwner} name={profile.display_name} />
      ) : (
        <>
          <div className="profile-panel-head">
            <h2 className="profile-panel-title">
              {tab.panelTitle}
              {hasMore && (
                <span className="profile-panel-count">
                  {" "}
                  · {RECENT_COUNT} of {total.toLocaleString("en-US")}
                </span>
              )}
            </h2>

            {hasMore && (
              <Link to={getCollectionPath(profile.id, tab.value)} className="profile-all-link">
                {getAllLinkLabel(tab, total)}
                <span className="arrow profile-all-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            )}
          </div>

          <ProfileCollectionGrid
            collection={tab.value}
            items={getRecent(items, tab.dateField)}
            isOwner={isOwner}
          />
        </>
      )}
    </div>
  );
}
