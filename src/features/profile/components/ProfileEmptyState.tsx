import { Link } from "react-router";
import EmptyState from "../../../shared/components/EmptyState.tsx";
import type { ProfileTab } from "../constants/profileTabs.ts";
import { getEmptyState } from "../utils/profileTabText.ts";

interface ProfileEmptyStateProps {
  tab: ProfileTab;
  isOwner: boolean;
  name: string;
}

export default function ProfileEmptyState({ tab, isOwner, name }: ProfileEmptyStateProps) {
  const { title, text, action } = getEmptyState(tab, isOwner, name);

  return (
    <div className="profile-empty">
      <EmptyState title={title} text={text}>
        {action && (
          <Link to={action.to} className="btn btn-primary">
            {action.label}
          </Link>
        )}
      </EmptyState>
    </div>
  );
}
