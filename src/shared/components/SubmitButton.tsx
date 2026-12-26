import type { MouseEvent } from "react";
import ButtonLabel from "./ButtonLabel.tsx";

interface SubmitButtonProps {
  isPending: boolean;
  label: string;
  pendingLabel: string;
  className?: string;
}

export default function SubmitButton({
  isPending,
  label,
  pendingLabel,
  className = "btn btn-primary",
}: SubmitButtonProps) {
  // Keeps focus in the field: its blur error could push the button down between mousedown and
  // mouseup and lose the click. Keyboard activation is unaffected.
  function handleMouseDown(event: MouseEvent) {
    event.preventDefault();
  }

  return (
    <>
      <button type="submit" disabled={isPending} onMouseDown={handleMouseDown} className={className}>
        <ButtonLabel isPending={isPending} label={label} pendingLabel={pendingLabel} />
      </button>

      {/* Focus usually stays in a field, so the new button text alone isn't announced */}
      <p role="status" className="sr-only">
        {isPending ? pendingLabel : ""}
      </p>
    </>
  );
}
