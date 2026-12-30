import type { PointerEventHandler, RefObject } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import { changeSpacing, SPACINGS } from "../../utils/textSpacing.ts";
import type { TextSpacing } from "../../utils/textSpacing.ts";

interface SpacingPanelProps {
  firstSliderRef: RefObject<HTMLInputElement | null>;
  spacing: TextSpacing;
  // Undefined: everything as usual. `slider`: all of its changes are one step for Ctrl+Z.
  onChange: (spacing: TextSpacing | undefined, slider?: string) => void;
  onPointerDown: PointerEventHandler;
  onBack: () => void;
}

const KEYS = ["letters", "lines", "paragraph"] as const;

// How far letters, lines and paragraphs of one field stand from each other
export default function SpacingPanel({ firstSliderRef, spacing, onChange, onPointerDown, onBack }: SpacingPanelProps) {
  const isUsual = KEYS.every((key) => spacing[key] === undefined);

  function handleReset() {
    if (isUsual) {
      return;
    }

    onChange(undefined);
    firstSliderRef.current?.focus({ preventScroll: true });
  }

  return (
    <div className="spacing-panel">
      <div className="spacing-head">
        <button type="button" aria-label="Text spacing, back to the menu" onClick={onBack}>
          <Icon name="chevronLeft" size={15} />
          Text spacing
        </button>
        <button type="button" aria-disabled={isUsual} onClick={handleReset}>
          Reset
        </button>
      </div>
      {KEYS.map((key, index) => {
        const { label, usual, unit, ...range } = SPACINGS[key];
        const value = spacing[key] ?? usual;

        return (
          <label key={key}>
            {label}
            <span aria-hidden="true">
              {value}
              {unit}
            </span>
            <input
              ref={index === 0 ? firstSliderRef : undefined}
              type="range"
              {...range}
              value={value}
              aria-valuetext={`${value}${unit}`}
              onPointerDown={onPointerDown}
              onChange={(event) => onChange(changeSpacing(spacing, key, Number(event.target.value)), key)}
              // Enter would save the entry
              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            />
          </label>
        );
      })}
    </div>
  );
}
