import { useId } from "react";
import type { ChangeEventHandler, MouseEventHandler } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import { STAR_COLORS } from "../constants/starColors.ts";

interface StarColorFieldProps {
  value: string;
  error?: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onMouseDown: MouseEventHandler;
}

// Native radios drawn as tiles; the chosen one gets a check mark, so it never relies on colour
export default function StarColorField({ value, error, onChange, onMouseDown }: StarColorFieldProps) {
  const hintId = useId();
  const errorId = useId();

  return (
    <fieldset className="star-color-field" aria-describedby={error ? `${errorId} ${hintId}` : hintId}>
      <legend className="label">Star colour</legend>
      <p id={hintId} className="field-hint mt-1.5">
        Colours the ring and the star around your portrait.
      </p>

      <div className="star-colors">
        {STAR_COLORS.map((color) => (
          <label key={color.value} className="star-color">
            <input
              type="radio"
              name="star_color"
              value={color.value}
              checked={value === color.value}
              onChange={onChange}
              onMouseDown={onMouseDown}
              className="star-color-input"
            />
            <span className="star-color-swatch" style={{ "--swatch": color.color }} aria-hidden="true">
              <Icon name="check" size={12} className="star-color-check" />
            </span>
            <span className="star-color-name">{color.label}</span>
          </label>
        ))}
      </div>

      {error && (
        <p id={errorId} className="field-error mt-1.5">
          {error}
        </p>
      )}
    </fieldset>
  );
}
