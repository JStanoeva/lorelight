import ReactionButton from "../../../shared/components/ReactionButton.tsx";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import { forgetConstellation } from "../hooks/useConstellation.ts";
import { useSaveStatus } from "../hooks/useSaveStatus.ts";
import { constellationService } from "../services/constellationService.ts";
import { getConstellationErrorMessage } from "../utils/constellationErrors.ts";

// Only for public entries: the database accepts saves of public lore only.
// For users; a guest gets a link to Login instead.
export default function SaveToConstellationButton({ loreId }: { loreId: string }) {
  const { user } = useAuth();
  const { isSaved, isLoading, error, refetch, setIsSaved } = useSaveStatus(loreId);

  async function handleRequest(isAdding: boolean) {
    if (!user) return;

    if (isAdding) {
      await constellationService.saveLore(loreId, user.id);
    } else {
      await constellationService.unsaveLore(loreId, user.id);
    }
    forgetConstellation();
  }

  return (
    <ReactionButton
      icon="starFive"
      activeIcon="starFiveFilled"
      tone="gold"
      texts={{
        label: "Save to constellation",
        activeLabel: "Saved to constellation",
        adding: "Saving to your Constellation…",
        removing: "Removing from your Constellation…",
        added: "Saved to your Constellation.",
        removed: "Removed from your Constellation.",
        checkFailed: "We couldn't check whether this entry is in your Constellation.",
      }}
      isActive={isSaved}
      isChecking={isLoading}
      checkError={error}
      onCheckAgain={refetch}
      onRequest={handleRequest}
      onChanged={setIsSaved}
      getRequestError={(requestError, isAdding) =>
        isAdding
          ? `This entry couldn't be saved to your Constellation. ${getConstellationErrorMessage(requestError, "save")}`
          : `This entry couldn't be removed from your Constellation. ${getConstellationErrorMessage(requestError, "remove")}`
      }
    />
  );
}
