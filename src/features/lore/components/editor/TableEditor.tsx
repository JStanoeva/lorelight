import { useState } from "react";
import { useEditorState } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import type { LoreNames } from "../../hooks/useLoreNames.ts";
import { useWordEditor } from "../../hooks/useWordEditor.ts";
import { readTable } from "../../utils/loreBody.ts";
import { getTableLook } from "../../utils/tableCells.ts";
import { canEditTable, TABLE_EXTENSIONS } from "../../utils/tableEditor.ts";
import type { TextEditors } from "../../utils/textEditors.ts";
import { isTyping } from "../../utils/wordSteps.ts";
import LoreTable from "../body/LoreTable.tsx";
import EditorFrame from "./EditorFrame.tsx";
import TableTools from "./TableTools.tsx";
import type { EditedLink } from "./WebLinkDialog.tsx";

interface TableEditorProps {
  // Of its field
  id: string;
  editors: TextEditors;
  // As it's stored
  content: unknown;
  names: LoreNames;
  isRtl: boolean;
  isLocked: boolean;
  shouldFocus: boolean;
  onChange: (content: JSONContent, isTyped: boolean) => void;
  onEditLink: (link: EditedLink) => void;
}

// A table that's written right where it's read
export default function TableEditor(props: TableEditorProps) {
  const [canEdit] = useState(() => canEditTable(props.content));

  if (canEdit) {
    return <WritableTable {...props} />;
  }

  const rows = readTable(props.content);
  return (
    <div>
      {rows.length > 0 && <LoreTable rows={rows} linkedLore={props.names.linkedLore} />}
      <p className="field-hint mt-2">This table holds something that can&apos;t be edited here. It stays as it is.</p>
    </div>
  );
}

function WritableTable(props: TableEditorProps) {
  const { id, editors, content, names, isRtl, isLocked, shouldFocus, onChange, onEditLink } = props;
  const editor = useWordEditor({
    id,
    editors,
    content,
    extensions: TABLE_EXTENSIONS,
    label: "Table",
    className: "rich-text lore-table",
    names,
    isLocked,
    shouldFocus,
    onUpdate: (newContent, { transaction }) => onChange(newContent, isTyping(transaction)),
  });
  const look = useEditorState({ editor, selector: (state) => getTableLook(state.editor.state) });

  return (
    <EditorFrame editor={editor} projectLore={names.projectLore} isLocked={isLocked} isTable onEditLink={onEditLink}>
      {!isLocked && <TableTools editor={editor} look={look} isRtl={isRtl} />}
    </EditorFrame>
  );
}
