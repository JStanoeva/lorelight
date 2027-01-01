import { Link } from "react-router";
import { getFirstLetter, getTextAttributes } from "../utils/writingSystem.ts";
import type { Tables } from "../../lib/database.types.ts";
import "../styles/creator-link.css";

interface CreatorLinkProps {
  userId: string;
  profile: Pick<Tables<"profiles">, "username" | "display_name"> | null;
  hasHandle?: boolean;
}

// `profile` is the joined profiles row, or null when it couldn't be read.
export default function CreatorLink({ userId, profile, hasHandle = true }: CreatorLinkProps) {
  const name = profile?.display_name ?? "Unknown creator";

  return (
    <Link to={`/profile/${userId}`} className="creator-link">
      <span className="creator-avatar" aria-hidden="true">
        {getFirstLetter(name)}
      </span>
      <span className="creator-name" {...getTextAttributes(name)}>
        {name}
      </span>
      {profile && hasHandle && <span className="creator-handle">@{profile.username}</span>}
    </Link>
  );
}
