import type { Ref } from "react";
import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import type { ProfileTab } from "../constants/profileTabs.ts";
import type { StarColor } from "../constants/starColors.ts";
import type { Profile } from "../services/profileService.ts";
import { formatCollectionCount } from "../utils/profileTabText.ts";
import ProfileAvatar from "./ProfileAvatar.tsx";
import ProfileAvatarImage from "./ProfileAvatarImage.tsx";

interface AllCollectionHeaderProps {
  profile: Profile;
  starColor: StarColor;
  tab: ProfileTab;
  total: number;
  isOwner: boolean;
  showCount: boolean;
  headingRef: Ref<HTMLHeadingElement>;
}

// `showCount` is false where the list shows its own count (the Constellation board)
export default function AllCollectionHeader({
  profile,
  starColor,
  tab,
  total,
  isOwner,
  showCount,
  headingRef,
}: AllCollectionHeaderProps) {
  return (
    <header className="profile-card profile-all-card">
      <Link to={`/profile/${profile.id}?tab=${tab.value}`} className="profile-back-link">
        <span aria-hidden="true" className="arrow">←</span>
        {isOwner ? (
          "Back to your profile"
        ) : (
          <span>
            Back to <WriterText text={profile.display_name} />&apos;s profile
          </span>
        )}
      </Link>

      <div className="profile-all-head">
        <ProfileAvatar seed={profile.id} size="small">
          <ProfileAvatarImage src={profile.avatar_url} seed={profile.id} colorHex={starColor.hex} />
        </ProfileAvatar>

        <div className="profile-all-text">
          <h1 ref={headingRef} tabIndex={-1} className="profile-all-title">
            {tab.allTitlePrefix} <WriterText text={profile.display_name} />
          </h1>
          {(showCount || isOwner) && (
            <p className="profile-all-count">
              {showCount && formatCollectionCount(tab, total)}
              {isOwner && (
                <span className="profile-all-note">
                  <Icon name="eye" size={14} className="profile-owner-note-icon" />
                  {tab.allOwnerNote}
                </span>
              )}
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
