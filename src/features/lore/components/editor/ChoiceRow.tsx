import type { ReactNode } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import type { Choice } from "../../constants/textChoices.ts";
import FieldSymbol from "../body/FieldSymbol.tsx";

interface ChoiceRowProps<Value extends string | number> {
  label: string;
  choices: Choice<Value>[];
  // Undefined: none of them, or different ones
  chosen: Value | undefined;
  onChoose: (value: Value) => void;
  // More buttons before the others
  children?: ReactNode;
}

function renderChoice<Value>({ text, icon, tone, symbol }: Choice<Value>) {
  if (tone) return <span className="tone-dot" data-tone={tone} />;
  if (symbol) return <FieldSymbol name={symbol} />;
  return icon ? <Icon name={icon} size={17} /> : text;
}

// Buttons beside each other, of which one is chosen: colours, symbols, alignments
export default function ChoiceRow<Value extends string | number>(props: ChoiceRowProps<Value>) {
  const { label, choices, chosen, onChoose, children } = props;

  return (
    <div role="group" aria-label={label} className="choice-row">
      {children}
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          aria-label={choice.label}
          title={choice.label}
          aria-pressed={choice.value === chosen}
          onClick={() => onChoose(choice.value)}
        >
          {renderChoice(choice)}
        </button>
      ))}
    </div>
  );
}
