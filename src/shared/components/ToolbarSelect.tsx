import type { IconName } from "../constants/icons.ts";
import Icon from "./Icon.tsx";
import "../styles/list-toolbar.css";

interface ToolbarSelectProps<Value extends string> {
  label: string;
  icon: IconName;
  value: Value;
  options: { value: Value; label: string }[];
  onChange: (value: Value) => void;
}

// A real select under quiet text, so keyboards and phones open the menu they know
export default function ToolbarSelect<Value extends string>({
  label,
  icon,
  value,
  options,
  onChange,
}: ToolbarSelectProps<Value>) {
  return (
    <span className="list-select">
      <Icon name={icon} size={18} />
      <select
        aria-label={label}
        value={value}
        // Every option comes from `options`, so the value is always one of theirs
        onChange={(event) => onChange(event.target.value as Value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" size={15} />
    </span>
  );
}
