import { memo, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import InlineText from "../../../../shared/components/InlineText.tsx";
import { cleanText } from "../../../../shared/utils/cleanText.ts";
import { countCharacters, isHttpUrl } from "../../../../shared/utils/validators.ts";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";
import { FIELD_KINDS } from "../../constants/fieldKinds.ts";
import { getFieldSymbol, getFieldTone } from "../../utils/fieldStyle.ts";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import { readField } from "../../utils/loreBody.ts";
import { LORE_CHARACTERS_MAX } from "../../utils/loreValidation.ts";
import { isObject, readText } from "../../utils/readJson.ts";
import type { JsonObject } from "../../utils/readJson.ts";
import { readLoreId } from "../../utils/richText.ts";
import { isHiddenField } from "../../utils/storedFields.ts";
import type { StoredField } from "../../utils/storedFields.ts";
import FieldSymbol from "../body/FieldSymbol.tsx";
import LoreFieldView from "../body/LoreFieldView.tsx";
import LoreLink from "../body/LoreLink.tsx";
import OnlyMeLabel from "../body/OnlyMeLabel.tsx";
import FieldPicture from "./FieldPicture.tsx";
import TextEditor from "./TextEditor.tsx";

const HAS_TONE = ["highlight", "spoiler", "quote"];

// The longest a line can get, in characters
const LINE_MAX = 150;
const NAME_MAX = 45;
const SPOILER_TITLE_MAX = 160;
const CAPTION_MAX = 300;

interface FieldEditorProps {
  field: StoredField;
  // While it's saving
  isLocked: boolean;
  shouldFocus: boolean;
  linkedLore: LinkedLoreById;
  onChange: (id: string, changes: JsonObject) => void;
  onRemove: (id: string, name: string, button: Element) => void;
  // Opens the dialog where its picture or its entry is chosen
  onChoose: (field: StoredField) => void;
  // The tags, which belong to the whole entry
  children?: ReactNode;
}

// What a screen reader calls it: "detail Age"
function getFieldName(field: StoredField) {
  const kind = FIELD_KINDS.find(({ type }) => type === field.type)?.label.toLowerCase() ?? "field";
  return ["detail", "link"].includes(field.type) ? `${kind} ${readText(field.label)}`.trim() : kind;
}

// One field while it's written: the shape it has on the reading page, with a ✕ beside it. memo:
// writing in one field doesn't draw the others again.
export default memo(function FieldEditor(props: FieldEditorProps) {
  const { field, isLocked, shouldFocus, onRemove, children } = props;
  const contentRef = useRef<HTMLDivElement>(null);
  const name = getFieldName(field);

  // A new field is ready to write: a picture is chosen first, and a suggested detail, which has its
  // name, goes on with its value
  useEffect(() => {
    if (shouldFocus) {
      const content = contentRef.current;
      const lines = [...(content?.querySelectorAll("textarea") ?? [])];
      (content?.querySelector("button") ?? lines.find((line) => !line.value))?.focus();
    }
  }, [shouldFocus]);

  return (
    // tabIndex -1: a tap anywhere on it shows its ✕
    <div
      role="group"
      aria-label={name}
      className="lore-field field-editor"
      tabIndex={-1}
      data-type={field.type}
      data-tone={HAS_TONE.includes(field.type) ? getFieldTone(field) : undefined}
    >
      {isHiddenField(field) && <OnlyMeLabel />}
      <div ref={contentRef}>{children || renderContent(props)}</div>
      <button
        type="button"
        className="field-remove"
        aria-label={`Remove ${name}`}
        title="Remove"
        disabled={isLocked}
        onClick={(event) => onRemove(field.id, name, event.currentTarget)}
      >
        <Icon name="close" size={17} />
      </button>
    </div>
  );
});

function renderContent({ field, isLocked, shouldFocus, linkedLore, onChange, onChoose }: FieldEditorProps) {
  // One line of a field, written straight into its JSON
  function renderLine(key: string, placeholder: string, limit: number, className = "", isOneLine = true) {
    const value = readText(field[key]);
    const isTooLong = countCharacters(cleanText(value)) > limit;

    return (
      <InlineText
        className={className}
        label={key === "value" && field.type === "detail" ? readText(field.label) || placeholder : placeholder}
        placeholder={placeholder}
        value={value}
        limit={limit}
        isOneLine={isOneLine}
        readOnly={isLocked}
        // Nothing is cut off: a long pasted text stays until its writer has shortened it
        error={isTooLong ? `This can be at most ${limit.toLocaleString("en-US")} characters.` : undefined}
        onChange={(event) => onChange(field.id, { [key]: event.target.value })}
      />
    );
  }

  function renderText(label: string, placeholder: string, canFocus = true) {
    return (
      <TextEditor
        label={label}
        placeholder={placeholder}
        content={field.content}
        spacing={field.spacing}
        isLocked={isLocked}
        shouldFocus={shouldFocus && canFocus}
        linkedLore={linkedLore}
        onChange={(content) => onChange(field.id, { content })}
      />
    );
  }

  switch (field.type) {
    case "text":
      return renderText("Text", "Write something…");

    case "highlight":
      return (
        <div className="lore-highlight">
          <FieldSymbol name={getFieldSymbol(field)} />
          {renderText("Highlight", "Write an important note…")}
        </div>
      );

    case "spoiler":
      return (
        <div className="lore-spoiler">
          <div className="lore-spoiler-title">
            <Icon name="chevronDown" />
            <div>{renderLine("label", "Spoiler title", SPOILER_TITLE_MAX)}</div>
          </div>
          {renderText("Spoiler text", "Write the hidden text…", false)}
        </div>
      );

    case "quote":
      return (
        <div className="lore-quote" dir={getTextAttributes(readText(field.value)).dir}>
          {renderLine("value", "Quotation", LORE_CHARACTERS_MAX, "lore-quote-words", false)}
          {renderLine("credit", "Source (optional)", LINE_MAX, "lore-quote-source")}
        </div>
      );

    case "detail":
      return (
        <div className="lore-detail">
          <div>{renderLine("label", "Field name", NAME_MAX, "lore-detail-name")}</div>
          <div>{renderLine("value", "Value", LINE_MAX, "", false)}</div>
        </div>
      );

    case "image":
      return (
        <figure className="lore-image">
          <FieldPicture
            url={isHttpUrl(readText(field.url)) ? readText(field.url) : ""}
            alt={readText(field.alt)}
            isLocked={isLocked}
            onChoose={() => onChoose(field)}
          />
          {renderLine("caption", "Caption (optional)", CAPTION_MAX, "lore-caption")}
        </figure>
      );

    case "link": {
      const target = isObject(field.target) ? field.target : {};
      return (
        <div className="field-link">
          <LoreLink
            loreId={readLoreId(target.kind, target.id)}
            label={readText(field.label)}
            linkedLore={linkedLore}
            isStill
          />
          <button
            type="button"
            className="field-link-change"
            aria-label={`Change ${getFieldName(field)}`}
            disabled={isLocked}
            onClick={() => onChoose(field)}
          >
            Change
          </button>
        </div>
      );
    }

    // A divider has nothing to write. Other kinds are shown and kept as they are.
    default: {
      const shownField = readField(field, []);
      return shownField ? (
        <LoreFieldView field={{ ...shownField, isHidden: false }} linkedLore={linkedLore} />
      ) : (
        <p className="lore-link-name">This field can&apos;t be edited here. It stays as it is.</p>
      );
    }
  }
}
