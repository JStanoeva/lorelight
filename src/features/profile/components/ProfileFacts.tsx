import { formatMonthYear } from "../../../shared/utils/formatDate.ts";
import type { Profile } from "../services/profileService.ts";

// Below the name, also while it's being edited
export default function ProfileFacts({ profile }: { profile: Profile }) {
  return (
    <p className="profile-facts">
      <span>@{profile.username}</span>
      <time dateTime={profile.created_at}>Joined {formatMonthYear(profile.created_at)}</time>
    </p>
  );
}
