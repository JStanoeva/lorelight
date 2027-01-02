import { useRef, useState } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import type { SavedEntry } from "../services/constellationService.ts";
import { getConstellationErrorMessage } from "../utils/constellationErrors.ts";
import "../styles/pin-star.css";

interface UnsaveButtonProps {
  entry: Pick<SavedEntry, "id" | "title">;
  // Takes it off the page once the database has confirmed it
  onRemove: (entryId: string) => Promise<void>;
}

// The star of a saved entry: pressed, it takes the entry out. Until the answer arrives it breathes.
export default function UnsaveButton({ entry, onRemove }: UnsaveButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");
  // A new key per failure, so the same message is announced again
  const [failedAttempts, setFailedAttempts] = useState(0);
  // A ref, not isPending: two clicks in the same moment both still see the old isPending
  const isRequestingRef = useRef(false);

  async function handleClick() {
    if (isRequestingRef.current) return;

    isRequestingRef.current = true;
    setIsPending(true);
    setError("");

    try {
      await onRemove(entry.id);
    } catch (requestError) {
      setError(`This entry couldn't be removed. ${getConstellationErrorMessage(requestError, "remove")}`);
      setFailedAttempts((count) => count + 1);
    } finally {
      isRequestingRef.current = false;
      setIsPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="pin-star"
        data-star="true"
        data-pending={isPending || undefined}
        aria-disabled={isPending || undefined}
        aria-label={`Remove ${entry.title} from your constellation`}
        title="Remove from constellation"
        onClick={handleClick}
      >
        <Icon name="starFiveFilled" size={19} />
      </button>
      <span role="status" className="sr-only">
        {isPending && "Removing…"}
      </span>
      {error && (
        <p key={failedAttempts} role="alert" className="pin-error">
          {error}
        </p>
      )}
    </>
  );
}
