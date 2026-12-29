import { useRef } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import Icon from "../../../../shared/components/Icon.tsx";

interface FieldGripProps {
  // Of its field
  name: string;
  anchorName: string;
  isMenuOpen: boolean;
  isLocked: boolean;
  // Opens its menu, or closes it
  onToggle: (grip: HTMLElement) => void;
}

// The six dots: dragged they move the field, pressed they open its menu. Not a <button>, because
// Firefox doesn't drag those.
export default function FieldGrip({ name, anchorName, isMenuOpen, isLocked, onToggle }: FieldGripProps) {
  const wasOpenRef = useRef(false);

  // A press outside of an open menu closes it, before the click arrives here
  function handleClick(event: MouseEvent<HTMLElement>) {
    if (!wasOpenRef.current && !isLocked) {
      onToggle(event.currentTarget);
    }
    wasOpenRef.current = false;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!isLocked && !event.repeat) {
        onToggle(event.currentTarget);
      }
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className="field-grip"
      style={{ anchorName }}
      draggable={!isLocked}
      aria-label={`Arrange ${name}`}
      aria-expanded={isMenuOpen}
      aria-disabled={isLocked || undefined}
      title="Drag or click to arrange"
      onPointerDown={() => {
        wasOpenRef.current = isMenuOpen;
      }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <Icon name="grip" size={17} />
    </div>
  );
}
