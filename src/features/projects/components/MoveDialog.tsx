import { useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import Dialog from "../../../shared/components/Dialog.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import type { IconName } from "../../../shared/constants/icons.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";

export interface MovePlace {
  // null: outside every folder
  id: string | null;
  name: string;
  icon: IconName;
  isCurrent?: boolean;
  isNameTaken?: boolean;
}

interface MoveDialogProps {
  title: string;
  places: MovePlace[];
  // Answers with a message to show, or "" when it's done
  onMove: (placeId: string | null) => Promise<string>;
  onClose: () => void;
  children: ReactNode;
}

// The way to move something without dragging. One press on a place moves it there.
export default function MoveDialog({ title, places, onMove, onClose, children }: MoveDialogProps) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");

  async function handleMove(placeId: string | null) {
    if (isPending) {
      return;
    }

    setIsPending(true);
    setError("");

    const message = await onMove(placeId);
    if (message) {
      setError(message);
      setIsPending(false);
    } else {
      onClose();
    }
  }

  function handleCancel(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest("dialog")?.close();
  }

  return (
    <Dialog title={title} description={children} isPending={isPending} onClose={onClose}>
      {places.length > 0 && (
        <ul className="move-places" aria-busy={isPending || undefined}>
          {places.map((place) => (
            <li key={place.id}>
              {/* aria-disabled while it moves: a disabled button would lose the focus */}
              <button
                type="button"
                disabled={place.isCurrent || place.isNameTaken}
                aria-current={place.isCurrent || undefined}
                aria-disabled={isPending || undefined}
                onClick={() => handleMove(place.id)}
              >
                <Icon name={place.icon} size={18} />
                <span {...getTextAttributes(place.name)}>{place.name}</span>
                {place.isCurrent && <Icon name="check" size={18} className="ml-auto" />}
                {place.isNameTaken && <span className="ml-auto shrink-0 text-sm">Name in use</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="alert-error mt-4 text-sm">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end">
        <button type="button" className="btn btn-ghost" disabled={isPending} onClick={handleCancel}>
          Cancel
        </button>
      </div>
      <p role="status" className="sr-only">
        {isPending ? "Moving…" : ""}
      </p>
    </Dialog>
  );
}
