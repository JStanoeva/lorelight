import { Link, useLocation } from "react-router";
import AppreciateButton from "../../appreciation/components/AppreciateButton.tsx";
import type { AppreciationChange } from "../../appreciation/utils/appreciationCount.ts";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import SaveToConstellationButton from "../../constellation/components/SaveToConstellationButton.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import type { LoreDetails } from "../services/loreService.ts";
import type { LoreVisibility } from "../utils/visibility.ts";

// The database only accepts appreciations and saves of lore that others can read
const CLOSED_REASONS = {
  private: "Only you can read this entry.",
  hidden: "The project is private, so only you can read this entry.",
};

interface LoreReactionsProps {
  entry: LoreDetails;
  visibility: LoreVisibility;
  // The count may still change
  isRefreshing: boolean;
  onAppreciationChange: (change: AppreciationChange) => void;
}

export default function LoreReactions({ entry, visibility, isRefreshing, onAppreciationChange }: LoreReactionsProps) {
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();

  if (visibility !== "public") {
    return (
      <p className="lore-end">
        <Icon name="lock" size={17} />
        {CLOSED_REASONS[visibility]}
      </p>
    );
  }

  // GuestGuard brings them back here afterwards (state.from)
  if (!isAuthLoading && !user) {
    return (
      <p className="lore-end">
        <Link to="/login" state={{ from: location }} className="lore-login">
          Log in to appreciate or save this entry
          <Icon name="arrowRight" />
        </Link>
      </p>
    );
  }

  return (
    <div className="lore-end">
      <AppreciateButton entry={entry} isRefreshing={isRefreshing} onCountChange={onAppreciationChange} />
      <SaveToConstellationButton loreId={entry.id} />
    </div>
  );
}
