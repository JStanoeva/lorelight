interface ButtonLabelProps {
  isPending: boolean;
  label: string;
  pendingLabel: string;
}

// Both labels share one grid cell, so the button is always as wide as the longer one and nothing
// beside it moves. `invisible` also hides the unused label from screen readers.
export default function ButtonLabel({ isPending, label, pendingLabel }: ButtonLabelProps) {
  return (
    <span className="grid place-items-center">
      <span className={isPending ? "invisible col-start-1 row-start-1" : "col-start-1 row-start-1"}>{label}</span>
      <span className={isPending ? "col-start-1 row-start-1" : "invisible col-start-1 row-start-1"}>
        {pendingLabel}
      </span>
    </span>
  );
}
