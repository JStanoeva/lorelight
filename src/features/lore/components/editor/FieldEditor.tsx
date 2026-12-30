import { memo, useEffect, useEffectEvent, useId, useRef } from "react";
import type { ReactNode, Ref } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import InlineText from "../../../../shared/components/InlineText.tsx";
import { cleanText } from "../../../../shared/utils/cleanText.ts";
import { countCharacters, isHttpUrl } from "../../../../shared/utils/validators.ts";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";
import { HiddenFieldContext } from "../../context/HiddenFieldContext.ts";
import { divideField, withKeys } from "../../utils/arrangeFields.ts";
import type { InsertPoint } from "../../utils/arrangeFields.ts";
import type { LoreNames } from "../../hooks/useLoreNames.ts";
import type { FieldResize, WordSource } from "../../utils/fieldHistory.ts";
import { getFieldName } from "../../utils/fieldName.ts";
import { getFieldSymbol, getFieldTone } from "../../utils/fieldStyle.ts";
import { readField, readFieldLayout } from "../../utils/loreBody.ts";
import { LORE_CHARACTERS_MAX } from "../../utils/loreValidation.ts";
import { getOlderNames, placeNames } from "../../utils/placeNames.ts";
import { isObject, readText } from "../../utils/readJson.ts";
import type { JsonObject } from "../../utils/readJson.ts";
import { readLoreId } from "../../utils/richText.ts";
import { createField, isEmptyContent, isHiddenField } from "../../utils/storedFields.ts";
import type { StoredField } from "../../utils/storedFields.ts";
import { formatStoryDate, toStoredDate } from "../../utils/storyDate.ts";
import type { StoryDate } from "../../utils/storyDate.ts";
import type { TextEditors } from "../../utils/textEditors.ts";
import { isNumber } from "../../utils/valueType.ts";
import FieldSymbol from "../body/FieldSymbol.tsx";
import LoreFieldView from "../body/LoreFieldView.tsx";
import LoreLink from "../body/LoreLink.tsx";
import OnlyMeLabel from "../body/OnlyMeLabel.tsx";
import DateField from "./DateField.tsx";
import FieldGrip from "./FieldGrip.tsx";
import FieldPicture from "./FieldPicture.tsx";
import OlderNames from "./OlderNames.tsx";
import type { PictureSize } from "./PictureCorners.tsx";
import TableEditor from "./TableEditor.tsx";
import TextEditor from "./TextEditor.tsx";
import type { TextTools } from "./TextEditor.tsx";
import type { EditedLink } from "./WebLinkDialog.tsx";

const HAS_TONE = ["highlight", "spoiler", "quote"];

// The longest a line can get, in characters
const LINE_MAX = 150;
const NAME_MAX = 45;
const SPOILER_TITLE_MAX = 160;
const CAPTION_MAX = 300;

// What the browser says about Ctrl+Z and Ctrl+Y in a line of text
const WORD_SOURCES: Record<string, WordSource> = { historyUndo: "undo", historyRedo: "redo" };

// The field whose menu is open
export interface ArrangedField {
  id: string;
  anchorName: string;
  // Its dots. With the Tab key the menu comes right after them.
  source: HTMLElement;
  // Null when it has no text, or one that can't be edited
  text: TextTools | null;
}

interface LineOptions {
  isOneLine?: boolean;
  isNumeric?: boolean;
}

interface FieldEditorProps {
  field: StoredField;
  editors: TextEditors;
  // Of its row, 100 when it's alone
  share: number;
  isRtl: boolean;
  isMenuOpen: boolean;
  isDragged: boolean;
  // While it's saving
  isLocked: boolean;
  shouldFocus: boolean;
  isUnderDivider: boolean;
  names: LoreNames;
  // The words of the entry's last date
  lastDate: string;
  onChange: (id: string, changes: JsonObject, source?: WordSource) => void;
  // With other words or another date, chosen with a button
  onReplace: (id: string, field: StoredField, label: string) => void;
  onRemove: (id: string, name: string, button: Element) => void;
  // Opens its menu. null closes it.
  onArrange: (arranged: ArrangedField | null) => void;
  onResize: (action: FieldResize) => void;
  // Opens the dialog where its picture or its entry is chosen
  onChoose: (field: StoredField) => void;
  onEditLink: (link: EditedLink) => void;
  // A new field, and the one to go on writing in
  onInsert: (field: StoredField, point: InsertPoint, nextId: string) => void;
  // The tags, which belong to the whole entry
  children?: ReactNode;
}

// One field while it's written: the shape it has on the reading page, with its dots and a ✕ beside
// it. memo: writing in one field doesn't draw the others again.
export default memo(function FieldEditor(props: FieldEditorProps) {
  const { field, isMenuOpen, isDragged, isLocked, shouldFocus, names, onRemove, onArrange, onReplace, children } = props;
  const isHidden = isHiddenField(field);
  const isDate = field.type === "date";
  const toolsRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<TextTools>(null);
  const anchorName = `--field-${useId()}`;
  const name = getFieldName(field);
  const { rowAlign, textAlign } = readFieldLayout(field);
  const olderNames = names.keepsNames && !isHidden ? getOlderNames(field, names.linkedLore) : [];

  function takeNewNames() {
    const [[renamed]] = placeNames([[field]], names.linkedLore, true);
    onReplace(field.id, { ...renamed, id: crypto.randomUUID() }, "Use the new name");
  }

  function handleToggle(source: HTMLElement) {
    onArrange(isMenuOpen ? null : { id: field.id, anchorName, source, text: textRef.current });
  }

  // A new field is ready to write: at its button, or its first empty line. A date gets its name
  // before its day, a text takes the focus itself, and a divider only has its dots.
  useEffect(() => {
    const content = contentRef.current;
    if (shouldFocus && content && !content.contains(document.activeElement)) {
      const lines = [...content.querySelectorAll("textarea")];
      const button = isDate ? null : content.querySelector("button");
      const target = button ?? lines.find((line) => !line.value) ?? lines.at(-1);
      if (target || !content.querySelector("[contenteditable]")) {
        (target ?? toolsRef.current?.querySelector<HTMLElement>(".field-grip"))?.focus();
      }
    }
  }, [shouldFocus, isDate]);

  // Ctrl+Z can draw a field anew while its menu is open, and that menu belongs to the old one
  const closeMenu = useEffectEvent(() => {
    if (isMenuOpen) onArrange(null);
  });
  useEffect(() => () => closeMenu(), []);

  return (
    // tabIndex -1: a tap anywhere on it shows its dots and its ✕
    <div
      role="group"
      aria-label={name}
      className={`lore-field field-editor ${isDragged ? "is-dragged" : ""}`}
      tabIndex={-1}
      // Its menu can stand beside it, so the colours that are tried out can be seen
      style={{ anchorName: isMenuOpen ? "--open-field" : undefined }}
      data-id={field.id}
      data-type={field.type}
      data-align={rowAlign}
      data-text-align={textAlign}
      data-tone={HAS_TONE.includes(field.type) ? getFieldTone(field) : undefined}
    >
      <div ref={toolsRef} className="field-tools">
        <FieldGrip
          name={name}
          anchorName={anchorName}
          isMenuOpen={isMenuOpen}
          isLocked={isLocked}
          onToggle={handleToggle}
        />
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
      {isHidden && <OnlyMeLabel />}
      <div ref={contentRef}>
        <HiddenFieldContext value={isHidden}>{children || renderContent(props, textRef)}</HiddenFieldContext>
      </div>
      {olderNames.length > 0 && <OlderNames names={olderNames} isLocked={isLocked} onReplace={takeNewNames} />}
    </div>
  );
});

function renderContent(props: FieldEditorProps, textRef: Ref<TextTools>) {
  const { field, editors, share, isRtl, isLocked, shouldFocus, isUnderDivider, names } = props;
  const { lastDate, onChange, onReplace, onChoose, onResize, onEditLink, onInsert } = props;

  // One line of a field, written straight into its JSON
  function renderLine(key: string, placeholder: string, limit: number, className = "", options: LineOptions = {}) {
    const { isOneLine = true, isNumeric = false } = options;
    const value = readText(field[key]);
    // Nothing is cut off: a long pasted text stays until its writer has shortened it
    let error;
    if (countCharacters(cleanText(value)) > limit) {
      error = `This can be at most ${limit.toLocaleString("en-US")} characters.`;
    } else if (isNumeric && !isNumber(value)) {
      error = "Enter a number, like 27 or 12.5. For words, change its type to Text.";
    }

    return (
      <InlineText
        className={className}
        label={key === "value" && field.type !== "quote" ? readText(field.label) || placeholder : placeholder}
        placeholder={placeholder}
        value={value}
        limit={limit}
        isOneLine={isOneLine}
        inputMode={isNumeric ? "decimal" : undefined}
        // As on the page: a number reads from left to right in Arabic lore too
        dir={isNumeric ? "auto" : undefined}
        readOnly={isLocked}
        error={error}
        onChange={({ target, nativeEvent }) => {
          const source = nativeEvent instanceof InputEvent ? WORD_SOURCES[nativeEvent.inputType] : undefined;
          onChange(field.id, { [key]: target.value }, source);
        }}
      />
    );
  }

  function renderText(label: string, placeholder: string, canFocus = true) {
    return (
      <TextEditor
        id={field.id}
        editors={editors}
        label={label}
        placeholder={placeholder}
        content={field.content}
        spacing={field.spacing}
        hasHeadings={field.type === "text"}
        isLocked={isLocked}
        shouldFocus={shouldFocus && canFocus}
        isUnderDivider={isUnderDivider}
        names={names}
        toolsRef={textRef}
        onChange={(content, source) => onChange(field.id, { content }, source)}
        onDivide={(parts) => {
          const divider = createField("divider", isHiddenField(field) ? { hidden: true } : {});
          const halves = divideField(field, parts);
          onInsert(divider, { at: "cursor", id: field.id, halves }, halves[1].id);
        }}
        onEditLink={onEditLink}
      />
    );
  }

  // With an id of its own, so Ctrl+Z brings the last date back
  function chooseDate(day: StoryDate | null) {
    const value = day ? formatStoryDate(day) : undefined;
    const newField = withKeys({ ...field, id: crypto.randomUUID() }, { value, date: day ? toStoredDate(day) : undefined });
    onReplace(field.id, newField, value ?? "No date");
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
          {/* A new one begins with its title */}
          {renderText("Spoiler text", "Write the hidden text…", !isEmptyContent(field.content))}
        </div>
      );

    case "quote":
      return (
        <div className="lore-quote" dir={getTextAttributes(readText(field.value)).dir}>
          {renderLine("value", "Quotation", LORE_CHARACTERS_MAX, "lore-quote-words", { isOneLine: false })}
          {renderLine("credit", "Source (optional)", LINE_MAX, "lore-quote-source")}
        </div>
      );

    case "detail":
    case "number":
    case "date":
      return (
        <div className="lore-detail">
          <div>{renderLine("label", "Field name", NAME_MAX, "lore-detail-name")}</div>
          <div>
            {field.type === "detail" && renderLine("value", "Value", LINE_MAX, "", { isOneLine: false })}
            {field.type === "number" && renderLine("value", "Number", LINE_MAX, "", { isNumeric: true })}
            {field.type === "date" && (
              <DateField
                name={readText(field.label).trim() || "Date"}
                value={readText(field.value)}
                date={field.date}
                lastDate={lastDate}
                isLocked={isLocked}
                onChoose={chooseDate}
              />
            )}
          </div>
        </div>
      );

    case "image": {
      const { width, place } = readFieldLayout(field);
      const resize = ({ side, ...size }: PictureSize) =>
        onResize({ type: "resize", id: field.id, ...size, side: (side === "left") === isRtl ? "end" : "start" });

      return (
        <figure className="lore-image">
          <FieldPicture
            url={isHttpUrl(readText(field.url)) ? readText(field.url) : ""}
            alt={readText(field.alt)}
            width={share < 100 ? share : (width ?? 100)}
            isCentered={share === 100 && place === "center"}
            isLocked={isLocked}
            onChoose={() => onChoose(field)}
            onResize={resize}
          />
          {renderLine("caption", "Caption (optional)", CAPTION_MAX, "lore-caption")}
        </figure>
      );
    }

    case "link": {
      const target = isObject(field.target) ? field.target : {};
      return (
        <div className="field-link">
          <LoreLink
            loreId={readLoreId(target.kind, target.id)}
            label={readText(field.label)}
            linkedLore={names.linkedLore}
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

    case "table":
      return (
        <TableEditor
          id={field.id}
          editors={editors}
          content={field.content}
          names={names}
          isRtl={isRtl}
          isLocked={isLocked}
          shouldFocus={shouldFocus}
          onChange={(content, source) => onChange(field.id, { content }, source)}
          onEditLink={onEditLink}
        />
      );

    // A divider has nothing to write. Other kinds are shown and kept as they are.
    default: {
      const shownField = readField(field, []);
      return shownField ? (
        <LoreFieldView field={{ ...shownField, isHidden: false }} linkedLore={names.linkedLore} />
      ) : (
        <p className="lore-link-name">This field can&apos;t be edited here. It stays as it is.</p>
      );
    }
  }
}
