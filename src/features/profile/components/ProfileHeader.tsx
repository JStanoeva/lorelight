import type { Ref } from "react";
import { Link } from "react-router";
import CancelledNote from "../../../shared/components/CancelledNote.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import UnsavedNote from "../../../shared/components/UnsavedNote.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { ProjectSummary } from "../../projects/services/projectService.ts";
import type { Profile } from "../services/profileService.ts";
import { getStarColor } from "../utils/getStarColor.ts";
import ProfileAvatarImage from "./ProfileAvatarImage.tsx";
import ProfileCrest from "./ProfileCrest.tsx";
import ProfileFacts from "./ProfileFacts.tsx";
import ProfileSpotlight from "./ProfileSpotlight.tsx";

interface ProfileHeaderProps {
  headingRef: Ref<HTMLHeadingElement>;
  editLinkRef: Ref<HTMLAnchorElement>;
  profile: Profile;
  spotlight: ProjectSummary | null;
  // Only for its owner
  editPath: string | null;
  isUnsaved: boolean;
  // Cancel has just taken changes away, and they can still come back
  onBringBack?: () => void;
}

export default function ProfileHeader(props: ProfileHeaderProps) {
  const { headingRef, editLinkRef, profile, spotlight, editPath, isUnsaved, onBringBack } = props;
  const starColor = getStarColor(profile.star_color);
  const bio = profile.bio?.trim() ?? "";

  return (
    <header className="profile-head">
      <div className="profile-about">
        <div className="profile-person">
          <ProfileCrest starColor={starColor}>
            <ProfileAvatarImage src={profile.avatar_url} seed={profile.id} tint={starColor.tint} />
          </ProfileCrest>

          <div className="profile-names">
            {/* tabIndex -1: it can take focus from code (after Try again), but isn't a Tab stop */}
            <h1 ref={headingRef} tabIndex={-1} className="profile-name" {...getTextAttributes(profile.display_name)}>
              {profile.display_name}
            </h1>
            <ProfileFacts profile={profile} />
          </div>
        </div>

        {bio && (
          <p className="profile-bio" {...getTextAttributes(bio)}>
            {bio}
          </p>
        )}

        {editPath && (
          <Link ref={editLinkRef} to={editPath} className="btn btn-ghost">
            <Icon name="pencil" size={18} />
            Edit profile
          </Link>
        )}

        {editPath && isUnsaved && (
          <div className="profile-read-note">
            <UnsavedNote editPath={editPath} />
          </div>
        )}
        {onBringBack && !isUnsaved && (
          <div className="profile-read-note">
            <CancelledNote onBringBack={onBringBack} />
          </div>
        )}
      </div>

      {spotlight && <ProfileSpotlight project={spotlight} />}
    </header>
  );
}
