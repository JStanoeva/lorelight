import type { RefObject } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import { TONE_LABELS, WITH_RICH_TEXT, WITH_SYMBOL, WITH_TEXT_ALIGN } from "../../constants/fieldKinds.ts";
import { ALIGN_CHOICES, SIZE_CHOICES, SYMBOL_CHOICES, TONE_CHOICES } from "../../constants/textChoices.ts";
import { withKeys } from "../../utils/arrangeFields.ts";
import type { FieldStyle } from "../../utils/fieldHistory.ts";
import { getFieldSymbol, getFieldTone } from "../../utils/fieldStyle.ts";
import type { SymbolName, Tone } from "../../utils/fieldStyle.ts";
import type { LineAlign, LineSize } from "../../utils/formatText.ts";
import { readFieldLayout } from "../../utils/loreBody.ts";
import type { StoredField } from "../../utils/storedFields.ts";
import ChoiceRow from "./ChoiceRow.tsx";
import type { TextTools } from "./TextEditor.tsx";

interface FieldLooksProps {
  field: StoredField;
  text: TextTools | null;
  spacingButtonRef: RefObject<HTMLButtonElement | null>;
  onStyle: (styles: FieldStyle["styles"]) => void;
  // When the words change with it. Closes the menu.
  onReplace: (field: StoredField, label: string) => void;
  onChooseSize: (size: LineSize) => void;
  onOpenSpacing: () => void;
}

// The part of a field's menu that says how the field looks. It stays open, so its choices can be
// tried out. The usual look isn't stored.
export default function FieldLooks(props: FieldLooksProps) {
  const { field, text, spacingButtonRef, onStyle, onReplace, onChooseSize, onOpenSpacing } = props;
  const { type } = field;
  const toneLabel = TONE_LABELS[type];

  function chooseTone(tone: Tone) {
    onStyle({ tone: tone === getFieldTone({ type }) ? undefined : tone });
  }

  function chooseSymbol(symbol: SymbolName) {
    onStyle({ mark: symbol === getFieldSymbol({ type }) ? undefined : symbol });
  }

  function chooseAlign(align: LineAlign) {
    const textAlign = align === "auto" ? undefined : align;
    const content = text?.getUnaligned();
    if (content) {
      const label = ALIGN_CHOICES.find(({ value }) => value === align)?.label ?? "";
      onReplace(withKeys({ ...field, id: crypto.randomUUID(), content }, { textAlign }), label);
    } else {
      onStyle({ textAlign });
    }
  }

  return (
    <>
      {toneLabel && (
        <ChoiceRow label={toneLabel} choices={TONE_CHOICES} chosen={getFieldTone(field)} onChoose={chooseTone} />
      )}
      {WITH_SYMBOL.includes(type) && (
        <ChoiceRow label="Symbol" choices={SYMBOL_CHOICES} chosen={getFieldSymbol(field)} onChoose={chooseSymbol} />
      )}
      {WITH_TEXT_ALIGN.includes(type) && (
        <ChoiceRow
          label="Text alignment"
          choices={ALIGN_CHOICES}
          chosen={readFieldLayout(field).textAlign ?? "auto"}
          onChoose={chooseAlign}
        />
      )}
      {type === "text" && text && (
        <ChoiceRow label="Text style" choices={SIZE_CHOICES} chosen={text.getSize()} onChoose={onChooseSize} />
      )}
      {WITH_RICH_TEXT.includes(type) && (
        <div className="field-menu-options">
          <button ref={spacingButtonRef} type="button" onClick={onOpenSpacing}>
            <Icon name="spacing" />
            Text spacing
            <Icon name="chevronRight" size={15} />
          </button>
        </div>
      )}
    </>
  );
}
