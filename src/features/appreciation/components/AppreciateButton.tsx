import ReactionButton from "../../../shared/components/ReactionButton.tsx";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import type { LoreDetails } from "../../lore/services/loreService.ts";
import { useAppreciation } from "../hooks/useAppreciation.ts";
import { appreciationService } from "../services/appreciationService.ts";
import { formatAppreciationCount, formatShortCount } from "../utils/appreciationCount.ts";
import type { AppreciationChange } from "../utils/appreciationCount.ts";
import { getAppreciationErrorMessage } from "../utils/appreciationErrors.ts";

interface AppreciateButtonProps {
  entry: Pick<LoreDetails, "id" | "appreciation_count">;
  // Its count is loaded again: a click before the answer would be missing in it
  isRefreshing: boolean;
  onCountChange: (change: AppreciationChange) => void;
}

// For users; a guest gets a link to Login instead
export default function AppreciateButton({ entry, isRefreshing, onCountChange }: AppreciateButtonProps) {
  const { user } = useAuth();
  const { hasAppreciated, isLoading, error, refetch, setHasAppreciated } = useAppreciation(entry.id);
  const count = entry.appreciation_count;
  const countOfOthers = hasAppreciated ? count - 1 : count;

  async function handleRequest(isAdding: boolean) {
    if (!user) return;

    if (isAdding) {
      await appreciationService.appreciate(entry.id, user.id);
    } else {
      await appreciationService.removeAppreciation(entry.id, user.id);
    }
  }

  function handleChanged(isAdding: boolean) {
    setHasAppreciated(isAdding);
    onCountChange(isAdding ? 1 : -1);
  }

  return (
    <ReactionButton
      icon="heart"
      activeIcon="heartFilled"
      tone="heart"
      texts={{
        label: "Appreciate",
        activeLabel: "Appreciated",
        adding: "Saving your appreciation…",
        removing: "Removing your appreciation…",
        added: "You appreciate this entry.",
        removed: "Your appreciation was removed.",
        checkFailed: "We couldn't check whether you've appreciated this entry.",
      }}
      shortCount={formatShortCount(countOfOthers)}
      activeShortCount={formatShortCount(countOfOthers + 1)}
      description={formatAppreciationCount(count)}
      isActive={hasAppreciated}
      isChecking={isLoading || isRefreshing}
      checkError={error}
      onCheckAgain={refetch}
      onRequest={handleRequest}
      onChanged={handleChanged}
      getRequestError={(requestError, isAdding) =>
        `Your appreciation couldn't be ${isAdding ? "saved" : "removed"}. ${getAppreciationErrorMessage(requestError)}`
      }
    />
  );
}
