import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import ProfileAvatarImage from "../../profile/components/ProfileAvatarImage.tsx";
import ProfileCrest from "../../profile/components/ProfileCrest.tsx";
import type { Profile } from "../../profile/services/profileService.ts";
import { getStarColor } from "../../profile/utils/getStarColor.ts";

interface AccountSummaryProps {
  userId: string;
  username: string;
  // Null while it's loading, and after an error
  profile: Profile | null;
  isLoading: boolean;
}

// Whose settings these are
export default function AccountSummary({ userId, username, profile, isLoading }: AccountSummaryProps) {
  const starColor = getStarColor(profile?.star_color);
  const name = profile?.display_name ?? "Your account";

  return (
    <section className="settings-row settings-owner">
      <ProfileCrest starColor={isLoading ? undefined : starColor}>
        {!isLoading && (
          <ProfileAvatarImage src={profile?.avatar_url ?? null} seed={userId} tint={starColor.tint} />
        )}
      </ProfileCrest>
      <div>
        {/* A space keeps the line's height until the name is here */}
        <h2 {...getTextAttributes(name)}>{isLoading ? "\u00a0" : name}</h2>
        {username && <p>@{username}</p>}
      </div>
      <Link to={`/profile/${userId}`} className="settings-link">
        View profile
        <Icon name="arrowRight" size={16} />
      </Link>
    </section>
  );
}
