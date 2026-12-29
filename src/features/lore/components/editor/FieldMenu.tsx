import { useState } from "react";
import type { RefObject } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import type { IconName } from "../../../../shared/constants/icons.ts";
import { getShares, getSmallestShare, ROW_MAX } from "../../utils/arrangeFields.ts";
import type { FieldStep, InsertPoint } from "../../utils/arrangeFields.ts";
import type { FieldMove, FieldResize } from "../../utils/fieldHistory.ts";
import { getFieldName } from "../../utils/fieldName.ts";
import { readFieldLayout } from "../../utils/loreBody.ts";
import { PICTURE_WIDTH_MIN } from "../../utils/rowLayout.ts";
import type { StoredField, StoredRow } from "../../utils/storedFields.ts";
import FieldPopover from "./FieldPopover.tsx";

interface MenuItem {
  label: string;
  icon: IconName;
  // Only for the choices beside each other
  isPressed?: boolean;
  // One of the two
  action?: FieldMove;
  point?: InsertPoint;
}

interface FieldMenuProps {
  ref: RefObject<HTMLDivElement | null>;
  id: string;
  rows: StoredRow[];
  anchorName: string;
  // Read from right to left: the first field stands on the right
  isRtl: boolean;
  // The two halves of its text, when the cursor stands between words
  halves: [StoredField, StoredField] | null;
  onArrange: (action: FieldMove, label: string) => void;
  onResize: (action: FieldResize) => void;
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
  halves,
  onArrange,
  onResize,
  onInsert,
  onClosed,
}: FieldMenuProps) {
  // Everything done with the slider while the menu is open is one step for Ctrl+Z
  const [gesture] = useState(() => crypto.randomUUID());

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
  const hasWidth = !isAlone || isPicture;
  const smallest = isAlone ? PICTURE_WIDTH_MIN : getSmallestShare(row.length);
  const largest = isAlone ? 100 : 100 - smallest * (row.length - 1);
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
  if (halves) items.push({ label: "Insert at cursor…", icon: "plus", point: { at: "cursor", id, halves } });
  if (!above) items.push({ label: "Insert above…", icon: "plus", point: { at: "start" } });
  items.push({ label: "Insert below…", icon: "plus", point: { at: "below", id } });

  // Closed first, because closing gives the focus back to the dots
  function choose({ label, action, point }: MenuItem) {
    ref.current?.hidePopover();
    if (action) onArrange(action, label);
    if (point) onInsert(point);
  }

  // The menu follows the dots, and those can move with the width. Under a finger on the slider it
  // has to stay where it is.
  function holdStill() {
    const menu = ref.current;
    if (menu) {
      const { left: x, top, height } = menu.getBoundingClientRect();
      const place = { left: `${x}px`, top: `${top}px`, maxHeight: `${height}px` };
      Object.assign(menu.style, { positionArea: "none", inset: "auto", margin: "0", ...place });
    }
  }

  return (
    <FieldPopover
      ref={ref}
      anchorName={anchorName}
      className="is-arranging"
      aria-label={`Arrange ${getFieldName(field)}`}
      onClosed={onClosed}
    >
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
            onChange={(event) => onResize({ type: "resize", id, width: Number(event.target.value), side: left, gesture })}
            // Enter would save the entry
            onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
          />
          <span aria-hidden="true">{width}%</span>
        </label>
      )}
      {!isAlone && renderChoices("Vertical alignment", rowPlaces)}
      {isAlone && isPicture && renderChoices("Alignment", picturePlaces)}

      <div className="field-menu-options">
        {items.map((item) => (
          <button key={item.label} type="button" onClick={() => choose(item)}>
            <Icon name={item.icon} />
            {item.label}
          </button>
        ))}
      </div>
    </FieldPopover>
  );

  function renderChoices(label: string, choices: MenuItem[]) {
    return (
      <div role="group" aria-label={label} className="field-menu-choices">
        {choices.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-label={item.label}
            title={item.label}
            aria-pressed={item.isPressed}
            onClick={() => choose(item)}
          >
            <Icon name={item.icon} size={17} />
          </button>
        ))}
      </div>
    );
  }
}
