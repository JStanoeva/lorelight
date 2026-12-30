import { useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import Icon from "../../../../shared/components/Icon.tsx";
import { canDeleteColumn, canDeleteRow, changeTable } from "../../utils/tableCells.ts";
import type { TableChange, TableLook } from "../../utils/tableCells.ts";
import FieldPopover from "./FieldPopover.tsx";

interface TableToolsProps {
  editor: Editor;
  look: TableLook;
  // Read from right to left: the next column stands on the left
  isRtl: boolean;
}

// Under a table: more rows and columns, and what can be done with those of the current cell
export default function TableTools({ editor, look, isRtl }: TableToolsProps) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const anchorName = `--table-${id}`;
  const menuId = `table-menu-${id}`;

  // While the entry is being saved they're gone. The table keeps the focus for them.
  useLayoutEffect(() => {
    const tools = ref.current;
    return () => {
      if (tools?.contains(document.activeElement)) editor.view.focus();
    };
  }, [editor]);

  function handleChange(change: TableChange) {
    changeTable(editor, change);
    editor.view.focus();
  }

  function renderButton(change: TableChange, label: string, content: ReactNode) {
    return (
      <button type="button" aria-label={label} title={label} onClick={() => handleChange(change)}>
        {content}
      </button>
    );
  }

  // Closed first, because closing gives the focus back to the button
  function renderOption(change: TableChange, label: string, icon: "plus" | "trash") {
    return (
      <button
        type="button"
        onClick={() => {
          menuRef.current?.hidePopover();
          handleChange(change);
        }}
      >
        <Icon name={icon} />
        {label}
      </button>
    );
  }

  return (
    // The cursor stays in its cell, because a press on a button doesn't take the focus out of the table
    <div ref={ref} className="table-tools" dir="ltr" onMouseDown={(event) => event.preventDefault()}>
      {renderButton("addRow", "Add row", <><Icon name="plus" size={15} /> Row</>)}
      {renderButton("addColumn", "Add column", <><Icon name="plus" size={15} /> Column</>)}
      <button
        type="button"
        aria-label="Row and column options"
        title="Insert or delete rows and columns"
        aria-expanded={isMenuOpen}
        style={{ anchorName }}
        popoverTarget={menuId}
      >
        <Icon name="more" size={17} />
      </button>
      <FieldPopover
        ref={menuRef}
        id={menuId}
        anchorName={anchorName}
        className="is-arranging is-short"
        aria-label="Rows and columns"
        onBeforeToggle={(event) => setIsMenuOpen(event.newState === "open")}
      >
        <div className="field-menu-options">
          {renderOption("insertRow", "Insert row below", "plus")}
          {renderOption("insertColumn", isRtl ? "Insert column left" : "Insert column right", "plus")}
          {canDeleteRow(look) && renderOption("deleteRow", `Delete row ${look.row}`, "trash")}
          {canDeleteColumn(look) && renderOption("deleteColumn", `Delete column ${look.column + 1}`, "trash")}
        </div>
      </FieldPopover>
    </div>
  );
}
