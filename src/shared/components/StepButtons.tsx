import { getShortcutName } from "../utils/isShortcut.ts";
import type { StepType } from "../utils/valueHistory.ts";
import Icon from "./Icon.tsx";
import "../styles/inline-editing.css";

// Whether there's a step to take back or to make again
export interface Steps {
  canUndo: boolean;
  canRedo: boolean;
  onPress: (type: StepType) => void;
}

// The arrows for Ctrl+Z and Ctrl+Y.
// aria-disabled, not disabled: a disabled button would drop keyboard focus to the page.
export default function StepButtons({ canUndo, canRedo, onPress }: Steps) {
  return (
    // Writing goes on, because a press on a button doesn't take the focus out of the text
    <div role="group" aria-label="Changes" dir="ltr" className="step-buttons" onMouseDown={(event) => event.preventDefault()}>
      <button
        type="button"
        aria-label="Undo"
        aria-keyshortcuts="Control+Z Meta+Z"
        title={`Undo (${getShortcutName("Z")})`}
        aria-disabled={!canUndo || undefined}
        onClick={() => canUndo && onPress("undo")}
      >
        <Icon name="undo" size={17} />
      </button>
      <button
        type="button"
        aria-label="Redo"
        aria-keyshortcuts="Control+Y Meta+Y"
        title={`Redo (${getShortcutName("Y")})`}
        aria-disabled={!canRedo || undefined}
        onClick={() => canRedo && onPress("redo")}
      >
        <Icon name="redo" size={17} />
      </button>
    </div>
  );
}
