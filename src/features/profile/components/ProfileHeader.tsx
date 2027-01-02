import type { Ref } from "react";
import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import { formatMonthYear } from "../../../shared/utils/formatDate.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { ProjectSummary } from "../../projects/services/projectService.ts";
import type { Profile } from "../services/profileService.ts";
import { getStarColor } from "../utils/getStarColor.ts";
import ProfileAvatarImage from "./ProfileAvatarImage.tsx";
import ProfileCrest from "./ProfileCrest.tsx";
import ProfileSpotlight from "./ProfileSpotlight.tsx";

interface ProfileHeaderProps {
  profile: Profile;
  spotlight: ProjectSummary | null;
  isOwner: boolean;
  headingRef: Ref<HTMLHeadingElement>;
}

export default function ProfileHeader({ profile, spotlight, isOwner, headingRef }: ProfileHeaderProps) {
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
            <p className="profile-facts">
              <span>@{profile.username}</span>
              <time dateTime={profile.created_at}>Joined {formatMonthYear(profile.created_at)}</time>
            </p>
          </div>
        </div>

        {bio && (
          <p className="profile-bio" {...getTextAttributes(bio)}>
            {bio}
          </p>
        )}

        {isOwner && (
          <Link to="/profile/edit" className="btn btn-ghost">
            <Icon name="pencil" size={18} />
            Edit profile
          </Link>
        )}
      </div>

      {spotlight && <ProfileSpotlight project={spotlight} />}
    </header>
  );
}
