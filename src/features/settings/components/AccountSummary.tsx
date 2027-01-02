import { Link } from "react-router";
import type { User } from "@supabase/supabase-js";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import { getUsername } from "../../auth/utils/getUsername.ts";
import ProfileAvatarImage from "../../profile/components/ProfileAvatarImage.tsx";
import ProfileCrest from "../../profile/components/ProfileCrest.tsx";
import { useOwnProfile } from "../../profile/hooks/useOwnProfile.ts";
import { getStarColor } from "../../profile/utils/getStarColor.ts";

// Whose settings these are. Without the profile, the rest of the page still works.
export default function AccountSummary({ user }: { user: User }) {
  const { profile, isLoading } = useOwnProfile();
  const starColor = getStarColor(profile?.star_color);
  const username = getUsername(user);
  const name = profile?.display_name ?? "Your account";

  return (
    <section className="settings-row settings-owner">
      <ProfileCrest starColor={isLoading ? undefined : starColor}>
        {!isLoading && (
          <ProfileAvatarImage src={profile?.avatar_url ?? null} seed={user.id} tint={starColor.tint} />
        )}
      </ProfileCrest>
      <div>
        {/* A space keeps the line's height until the name is here */}
        <h2 {...getTextAttributes(name)}>{isLoading ? "\u00a0" : name}</h2>
        {username && <p>@{username}</p>}
      </div>
      <Link to={`/profile/${user.id}`} className="settings-link">
        View profile
        <Icon name="arrowRight" size={16} />
      </Link>
    </section>
  );
}
