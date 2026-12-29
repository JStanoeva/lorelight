import type { IconName } from "../constants/icons.ts";
import Icon from "./Icon.tsx";

interface ViewSwitchProps<View extends string> {
  value: View;
  options: { value: View; label: string; icon: IconName }[];
  onChange: (view: View) => void;
}

export default function ViewSwitch<View extends string>({ value, options, onChange }: ViewSwitchProps<View>) {
  return (
    <div role="group" aria-label="Layout" className="list-views">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={option.value === value}
          aria-label={option.label}
          title={option.label}
          className="list-view"
        >
          <Icon name={option.icon} size={18} />
        </button>
      ))}
    </div>
  );
}
