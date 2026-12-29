import Icon from "./Icon.tsx";
import "../styles/inline-editing.css";

interface EditButtonsProps {
  isPending: boolean;
  onCancel: () => void;
}

// Cancel and Save for a page that's edited in place. On a phone only their icons are seen.
// aria-disabled, not disabled: a disabled button would drop keyboard focus to the page.
export default function EditButtons({ isPending, onCancel }: EditButtonsProps) {
  return (
    <div className="edit-buttons">
      <button
        type="button"
        className="btn edit-cancel"
        aria-disabled={isPending || undefined}
        onClick={() => !isPending && onCancel()}
      >
        <Icon name="close" size={18} />
        <span className="edit-buttons-label">Cancel</span>
      </button>
      <button type="submit" className="btn btn-primary edit-save" aria-disabled={isPending || undefined}>
        <Icon name="check" size={18} />
        <span className="edit-buttons-label">{isPending ? "Saving…" : "Save"}</span>
      </button>
      <p role="status" className="sr-only">
        {isPending ? "Saving…" : ""}
      </p>
    </div>
  );
}
