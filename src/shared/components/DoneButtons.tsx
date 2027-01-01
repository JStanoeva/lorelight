import type { SaveStatus } from "../utils/autosaver.ts";
import Icon from "./Icon.tsx";
import "../styles/inline-editing.css";

interface DoneButtonsProps {
  status: SaveStatus;
  // Whether this browser has room for what isn't saved yet
  isKept: boolean;
  // The last words are on their way, and then the page closes
  isWaiting: boolean;
  // Public has been chosen, and everybody sees it once the button is pressed
  isPublishing: boolean;
  onCancel: () => void;
}

function getStatusText(status: SaveStatus, isKept: boolean) {
  if (status === "waiting") return "Saving…";
  if (status === "saved") return "Saved";
  if (status === "failed") return isKept ? "Kept on this device" : "Not saved";
  return status === "kept" ? "Not saved yet" : "";
}

// For a page that saves itself. On a phone, Done and the status are only an icon.
// aria-disabled, not disabled: a disabled button would drop keyboard focus to the page.
export default function DoneButtons({ status, isKept, isWaiting, isPublishing, onCancel }: DoneButtonsProps) {
  const text = getStatusText(status, isKept);
  const hasProblem = status === "failed" || status === "kept";

  return (
    <div className="edit-buttons">
      <p className={`edit-status ${hasProblem ? "has-problem" : ""}`} aria-hidden={hasProblem || undefined}>
        {status === "saved" && <Icon name="check" size={15} />}
        {status === "waiting" && <Icon name="more" size={15} className="edit-status-dots" />}
        <span>{text}</span>
      </p>
      <button
        type="button"
        className="btn edit-cancel"
        aria-disabled={isWaiting || undefined}
        title="Undo everything since you pressed Edit"
        onClick={() => !isWaiting && onCancel()}
      >
        Cancel
      </button>
      <button
        type="submit"
        className={`btn btn-primary edit-done ${isPublishing ? "is-publishing" : ""}`}
        aria-disabled={isWaiting || undefined}
      >
        <Icon name="check" size={18} />
        <span className="edit-buttons-label">{isPublishing ? "Publish" : "Done"}</span>
      </button>
      {/* Nobody wants to hear "Saved" after every sentence */}
      <p role="status" className="sr-only">
        {hasProblem ? text : ""}
      </p>
    </div>
  );
}
