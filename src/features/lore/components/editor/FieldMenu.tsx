import { useRef, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import Icon from "../../../../shared/components/Icon.tsx";
import type { IconName } from "../../../../shared/constants/icons.ts";
import { WITH_TEXT_ALIGN } from "../../constants/fieldKinds.ts";
import { VALUE_CHOICES } from "../../constants/textChoices.ts";
import { getShares, getSmallestShare, ROW_MAX, splitField } from "../../utils/arrangeFields.ts";
import type { FieldStep, InsertPoint } from "../../utils/arrangeFields.ts";
import type { FieldMove, FieldResize, FieldStyle } from "../../utils/fieldHistory.ts";
import { getFieldName } from "../../utils/fieldName.ts";
import type { LineSize } from "../../utils/formatText.ts";
import { readFieldLayout } from "../../utils/loreBody.ts";
import { PICTURE_WIDTH_MIN } from "../../utils/rowLayout.ts";
import { isHiddenField } from "../../utils/storedFields.ts";
import type { StoredField, StoredRow } from "../../utils/storedFields.ts";
import { getTextSpacing } from "../../utils/textSpacing.ts";
import { VALUE_TYPES, withValueType } from "../../utils/valueType.ts";
import ChoiceRow from "./ChoiceRow.tsx";
import FieldLooks from "./FieldLooks.tsx";
import FieldPopover from "./FieldPopover.tsx";
import SpacingPanel from "./SpacingPanel.tsx";
import type { TextTools } from "./TextEditor.tsx";

interface MenuItem {
  label: string;
  icon: IconName;
  // Only for the choices beside each other
  isPressed?: boolean;
  // One of the two. "cursor": between the words of its text.
  action?: FieldMove;
  point?: InsertPoint | "cursor";
}

interface FieldMenuProps {
  ref: RefObject<HTMLDivElement | null>;
  id: string;
  rows: StoredRow[];
  anchorName: string;
  // Read from right to left: the first field stands on the right
  isRtl: boolean;
  text: TextTools | null;
  onArrange: (action: FieldMove, label: string) => void;
  // The menu stays open
  onAdjust: (action: FieldResize | FieldStyle) => void;
  // Hides it from readers, or shows it again
  onHide: (field: StoredField) => void;
  onInsert: (point: InsertPoint) => void;
  onClosed: () => void;
}

// Everything the dots of a field can do. Whatever can be dragged is in here too, for keyboards and
// fingers.
export default function FieldMenu({
  ref,
  id,
  rows,
  anchorName,
  isRtl,
  text,
  onArrange,
  onAdjust,
  onHide,
  onInsert,
  onClosed,
}: FieldMenuProps) {
  // Everything done with one slider while the menu is open is one step for Ctrl+Z
  const [gesture] = useState(() => crypto.randomUUID());
  const [isBetweenWords] = useState(() => Boolean(text?.split()));
  const [isSpacingOpen, setIsSpacingOpen] = useState(false);
  // The kind of value its own one doesn't fit
  const [refusedType, setRefusedType] = useState("");
  const spacingButtonRef = useRef<HTMLButtonElement>(null);
  const firstSliderRef = useRef<HTMLInputElement>(null);

  const index = rows.findIndex((row) => row.some((field) => field.id === id));
  const row = rows[index] ?? [];
  const column = row.findIndex((field) => field.id === id);
  const field = row[column];
  if (!field) {
    return null;
  }

  const above = rows[index - 1];
  const below = rows[index + 1];
  const isAlone = row.length === 1;
  const isPicture = field.type === "image";
  const hasLooks = field.type === "divider" || WITH_TEXT_ALIGN.includes(field.type);
  const hasWidth = !isAlone || isPicture;
  const smallest = isAlone ? PICTURE_WIDTH_MIN : getSmallestShare(row.length);
  const largest = isAlone ? 100 : 100 - smallest * (row.length - 1);
  const isHidden = isHiddenField(field);
  const layout = readFieldLayout(field);
  const width = Math.round(isAlone ? (layout.width ?? 100) : getShares(row)[column]);
  const [left, right] = isRtl ? (["end", "start"] as const) : (["start", "end"] as const);

  const picturePlaces: MenuItem[] = (
    [
      ["Align left", "alignLeft", left],
      ["Center", "alignCenter", "center"],
      ["Align right", "alignRight", right],
    ] as const
  ).map(([label, icon, spot]) => ({
    label,
    icon,
    isPressed: width < 100 && !layout.side && layout.place === spot,
    action: { type: "picture", id, spot },
  }));

  const rowPlaces: MenuItem[] = (
    [
      ["Align top", "alignTop", "top"],
      ["Align middle", "alignMiddle", "middle"],
      ["Align bottom", "alignBottom", "bottom"],
    ] as const
  ).map(([label, icon, align]) => ({
    label,
    icon,
    isPressed: (layout.rowAlign ?? "top") === align,
    action: { type: "align", id, align },
  }));

  const items: MenuItem[] = [];
  function addMove(label: string, icon: IconName, step: FieldStep) {
    items.push({ label, icon, action: { type: "move", id, step } });
  }

  if (isPicture) {
    items.push(
      { label: "Wrap left", icon: "wrapLeft", action: { type: "picture", id, spot: isRtl ? "wrapEnd" : "wrapStart" } },
      { label: "Wrap right", icon: "wrapRight", action: { type: "picture", id, spot: isRtl ? "wrapStart" : "wrapEnd" } },
    );
    if (!isAlone || width < 100) {
      items.push({ label: "Full width", icon: "fullWidth", action: { type: "picture", id, spot: "full" } });
    }
  }
  if (field.type !== "tags") {
    items.push({ label: "Duplicate", icon: "copy", action: { type: "duplicate", id, copyId: crypto.randomUUID() } });
  }
  if (above) addMove("Move up", "arrowUp", "up");
  if (below) addMove("Move down", "arrowDown", "down");
  if (row.length === 2) {
    addMove("Swap sides", "swap", column === 0 ? "forward" : "back");
  } else {
    if (column > 0) addMove(isRtl ? "Move right" : "Move left", isRtl ? "arrowRight" : "arrowLeft", "back");
    if (column < row.length - 1) addMove(isRtl ? "Move left" : "Move right", isRtl ? "arrowLeft" : "arrowRight", "forward");
  }
  if (!isAlone && !isPicture) addMove("Full width", "fullWidth", "alone");
  if (above && above.length < ROW_MAX) {
    addMove(above.length === 1 ? "Pair with previous" : "Join row above", "pair", "joinAbove");
  }
  if (below && below.length < ROW_MAX) {
    addMove(below.length === 1 ? "Pair with next" : "Join row below", "pair", "joinBelow");
  }
  if (isBetweenWords) items.push({ label: "Insert at cursor…", icon: "plus", point: "cursor" });
  if (!above) items.push({ label: "Insert above…", icon: "plus", point: { at: "start" } });
  items.push({ label: "Insert below…", icon: "plus", point: { at: "below", id } });

  function style(styles: FieldStyle["styles"], slider?: string) {
    onAdjust({ type: "style", id, styles, gesture: slider && `${gesture} ${slider}` });
  }

  function replace(newField: StoredField, label: string) {
    ref.current?.hidePopover();
    onArrange({ type: "replace", id, field: newField }, label);
  }

  function chooseValueType(type: string) {
    const changed = type === field.type ? field : withValueType(field, type);
    setRefusedType(changed ? "" : type);
    if (changed && changed !== field) {
      replace(changed, VALUE_CHOICES.find(({ value }) => value === type)?.label ?? "");
    }
  }

  function toggleHidden() {
    ref.current?.hidePopover();
    onHide(field);
  }

  // Closed first, because the text takes the focus
  function chooseSize(size: LineSize) {
    ref.current?.hidePopover();
    text?.setSize(size);
  }

  function showSpacing(isOpen: boolean) {
    flushSync(() => setIsSpacingOpen(isOpen));
    (isOpen ? firstSliderRef : spacingButtonRef).current?.focus({ preventScroll: true });
  }

  // Closed first, because closing gives the focus back to the dots
  function choose({ label, action, point }: MenuItem) {
    ref.current?.hidePopover();
    const parts = text?.split();
    if (action) onArrange(action, label);
    if (point === "cursor") {
      if (parts) onInsert({ at: "cursor", id, halves: splitField(field, parts) });
    } else if (point) {
      onInsert(point);
    }
  }

  // The menu follows the dots, and those can move with the width. Under a finger on the slider it
  // has to stay where it is.
  function holdStill() {
    const menu = ref.current;
    if (menu) {
      const { left: x, top, height } = menu.getBoundingClientRect();
      const place = { left: `${x}px`, top: `${top}px`, maxHeight: `${height}px` };
      const still = { positionArea: "none", positionTryFallbacks: "none", inset: "auto", margin: "0" };
      Object.assign(menu.style, still, place);
    }
  }

  return (
    <FieldPopover
      ref={ref}
      anchorName={anchorName}
      className={`is-arranging ${hasLooks ? "is-beside" : ""} ${isRtl ? "is-rtl" : ""}`}
      aria-label={`Arrange ${getFieldName(field)}`}
      onClosed={onClosed}
    >
      {isSpacingOpen ? (
        <SpacingPanel
          firstSliderRef={firstSliderRef}
          spacing={getTextSpacing(field.spacing)}
          onChange={(spacing, slider) => style({ spacing }, slider)}
          onPointerDown={holdStill}
          onBack={() => showSpacing(false)}
        />
      ) : (
        renderMenu()
      )}
    </FieldPopover>
  );

  function renderMenu() {
    return (
      <>
        <FieldLooks
          field={field}
          text={text}
          spacingButtonRef={spacingButtonRef}
          onStyle={style}
          onReplace={replace}
          onChooseSize={chooseSize}
          onOpenSpacing={() => showSpacing(true)}
        />
        {VALUE_TYPES.includes(field.type) && (
          <ChoiceRow label="Value type" choices={VALUE_CHOICES} chosen={field.type} onChoose={chooseValueType} />
        )}
        <p role="status" className="field-menu-problem">
          {refusedType && `Its value isn't a ${refusedType}. Clear it first.`}
        </p>
        {hasWidth && <p className="field-menu-note">On wider screens</p>}
        {hasWidth && (
          <label className="field-menu-width">
            Width
            <input
              type="range"
              min={smallest}
              max={largest}
              value={width}
              onPointerDown={holdStill}
              onChange={(event) =>
                onAdjust({ type: "resize", id, width: Number(event.target.value), side: left, gesture })
              }
              // Enter would save the entry
              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            />
            <span aria-hidden="true">{width}%</span>
          </label>
        )}
        {!isAlone && renderChoices("Vertical alignment", rowPlaces)}
        {isAlone && isPicture && renderChoices("Alignment", picturePlaces)}

        <div className="field-menu-options">
          <button
            type="button"
            aria-pressed={isHidden}
            title={isHidden ? "Show this field to readers" : "Hide this field from readers"}
            onClick={toggleHidden}
          >
            <Icon name="lock" />
            Only me
            {isHidden && <Icon name="check" size={16} />}
          </button>
          {items.map((item) => (
            <button key={item.label} type="button" onClick={() => choose(item)}>
              <Icon name={item.icon} />
              {item.label}
            </button>
          ))}
        </div>
      </>
    );
  }

  function renderChoices(label: string, choices: MenuItem[]) {
    return (
      <ChoiceRow
        label={label}
        choices={choices.map((item) => ({ value: item.label, label: item.label, icon: item.icon }))}
        chosen={choices.find((item) => item.isPressed)?.label}
        onChoose={(chosen) => choices.filter((item) => item.label === chosen).forEach(choose)}
      />
    );
  }
}
