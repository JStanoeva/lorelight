import { useId, useRef, useState } from "react";
import type { IconName } from "../constants/icons.ts";
import { getErrorMessage } from "../utils/getErrorMessage.ts";
import ErrorMessage from "./ErrorMessage.tsx";
import Icon from "./Icon.tsx";
import "../styles/reaction-button.css";

// The words for each moment. adding and removing: while the request runs; added and removed: after.
interface ReactionTexts {
  label: string;
  activeLabel: string;
  adding: string;
  removing: string;
  added: string;
  removed: string;
  checkFailed: string;
}

interface ReactionButtonProps {
  icon: IconName;
  activeIcon: IconName;
  tone: "heart" | "gold";
  texts: ReactionTexts;
  // Shown after each label. Screen readers get the description instead.
  shortCount?: string;
  activeShortCount?: string;
  description?: string;
  isActive: boolean;
  // Whether it's active isn't known yet
  isChecking: boolean;
  checkError: unknown;
  onCheckAgain: () => void;
  onRequest: (isAdding: boolean) => Promise<void>;
  // The database said yes
  onChanged: (isAdding: boolean) => void;
  getRequestError: (error: unknown, isAdding: boolean) => string;
}

// Appreciate and Save. Nothing changes before the database answers: until then the icon breathes.
export default function ReactionButton({
  icon,
  activeIcon,
  tone,
  texts,
  shortCount = "",
  activeShortCount = "",
  description = "",
  isActive,
  isChecking,
  checkError,
  onCheckAgain,
  onRequest,
  onChanged,
  getRequestError,
}: ReactionButtonProps) {
  const descriptionId = useId();
  const [isPending, setIsPending] = useState(false);
  const [requestError, setRequestError] = useState("");
  // A new key per failure, so the same message is announced again
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [resultNote, setResultNote] = useState("");
  // Used as the icon's key, so bumping it replays the "pop"
  const [popCount, setPopCount] = useState(0);
  // A ref, not isPending: two clicks in the same moment both still see the old isPending
  const isRequestingRef = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const isStatusKnown = !isChecking && !checkError;
  // Used for aria-disabled, not disabled: a disabled button would drop keyboard focus to the page
  const isWaiting = !isStatusKnown || isPending;
  const isOn = isStatusKnown && isActive;

  async function handleClick() {
    if (isWaiting || isRequestingRef.current) {
      return;
    }

    const isAdding = !isActive;
    isRequestingRef.current = true;
    setIsPending(true);
    setRequestError("");
    setResultNote("");

    try {
      await onRequest(isAdding);
      onChanged(isAdding);
      setResultNote(isAdding ? texts.added : texts.removed);
      setPopCount((current) => (isAdding ? current + 1 : 0));
    } catch (error) {
      setRequestError(getRequestError(error, isAdding));
      setFailedAttempts((current) => current + 1);
      // Without this, a filled heart would pop again when the breathing stops
      setPopCount(0);
    } finally {
      isRequestingRef.current = false;
      setIsPending(false);
    }
  }

  // Try again disappears with the error, so focus moves to the button instead of the page
  function handleCheckAgain() {
    onCheckAgain();
    buttonRef.current?.focus();
  }

  return (
    <div className="reaction" data-tone={tone}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-ghost reaction-button"
        aria-disabled={isWaiting || undefined}
        aria-describedby={description ? descriptionId : undefined}
        data-active={isOn || undefined}
        data-pending={isPending || undefined}
        onClick={handleClick}
      >
        <Icon
          key={popCount}
          name={isOn ? activeIcon : icon}
          size={18}
          className={isOn && !isPending && popCount > 0 ? "is-popping" : ""}
        />
        {/* Both labels share one place, so the button beside it doesn't move when they change */}
        <span className="reaction-labels">
          <span className={isOn ? "invisible" : ""}>
            {texts.label}
            <span aria-hidden="true">{shortCount && ` · ${shortCount}`}</span>
          </span>
          <span className={isOn ? "" : "invisible"}>
            {texts.activeLabel}
            <span aria-hidden="true">{activeShortCount && ` · ${activeShortCount}`}</span>
          </span>
        </span>
      </button>
      {/* `hidden` keeps it from being read twice: aria-describedby still reads hidden text */}
      <span id={descriptionId} hidden>
        {description}
      </span>
      <span role="status" className="sr-only">
        {isPending ? (isActive ? texts.removing : texts.adding) : resultNote}
      </span>

      {requestError && (
        <p key={failedAttempts} className="reaction-error" role="alert">
          {requestError}
        </p>
      )}

      {Boolean(checkError) && (
        <div className="reaction-error">
          <ErrorMessage message={`${texts.checkFailed} ${getErrorMessage(checkError)}`} onRetry={handleCheckAgain} />
        </div>
      )}
    </div>
  );
}
