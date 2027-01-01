import { useId, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, KeyboardEvent, ReactNode } from "react";
import { EditorContent, useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { isShortcut } from "../../../../shared/utils/isShortcut.ts";
import { useMentionMenu } from "../../hooks/useMentionMenu.ts";
import type { LinkedLore } from "../../services/loreService.ts";
import { getTextLook, setLink } from "../../utils/formatText.ts";
import { readText } from "../../utils/readJson.ts";
import FormatToolbar from "./FormatToolbar.tsx";
import MentionMenu from "./MentionMenu.tsx";
import type { EditedLink } from "./WebLinkDialog.tsx";

interface EditorFrameProps {
  editor: Editor;
  // What can be mentioned
  projectLore: LinkedLore[];
  isLocked: boolean;
  isTable?: boolean;
  hasHeadings?: boolean;
  style?: CSSProperties & Record<`--${string}`, string | undefined>;
  // Opens the dialog for a link to another site
  onEditLink: (link: EditedLink) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  // Under the words
  children?: ReactNode;
}

// The words of a text or a table while they're written, with what opens beside them: the toolbar
// above selected words, and the list of entries after an @
export default function EditorFrame(props: EditorFrameProps) {
  const { editor, projectLore, isLocked, isTable = false, hasHeadings = false, style, onEditLink, children } = props;
  const toolbarRef = useRef<HTMLDivElement>(null);
  const mentionMenuId = useId();
  // In the words, or in what belongs to them
  const [hasFocus, setHasFocus] = useState(false);
  const look = useEditorState({ editor, selector: (state) => getTextLook(state.editor) });
  const { query, choices, index, choose, handleKeyDown: handleMentionKey } = useMentionMenu(editor, projectLore, isTable);

  if (isLocked && hasFocus) {
    setHasFocus(false);
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setHasFocus(false);
    }
  }

  function editLink() {
    onEditLink({
      address: readText(editor.getAttributes("link").href),
      onChoose: (address) => setLink(editor, address),
      // The dialog gives the focus back, but not the selected words
      onClosed: () => editor.view.focus(),
    });
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (isShortcut(event, "k") && !isLocked) {
      event.preventDefault();
      editLink();
    } else if (event.altKey && event.key === "F10") {
      event.preventDefault();
      toolbarRef.current?.querySelector<HTMLElement>(".format-buttons > button")?.focus();
    }
  }

  return (
    <div
      className="text-editor"
      style={style}
      onFocus={() => setHasFocus(true)}
      onBlur={handleBlur}
      onKeyDownCapture={(event) => {
        props.onKeyDown?.(event);
        handleMentionKey(event);
      }}
      onKeyDown={handleKeyDown}
    >
      <EditorContent editor={editor} />
      {look.hasWords && hasFocus && !isLocked && (
        <FormatToolbar
          ref={toolbarRef}
          editor={editor}
          look={look}
          hasHeadings={hasHeadings}
          hasLists={!isTable}
          onEditLink={editLink}
        />
      )}
      {query && choices.length > 0 && !isLocked && (
        <MentionMenu
          id={mentionMenuId}
          editor={editor}
          query={query}
          choices={choices}
          index={index}
          isInTable={isTable}
          onChoose={choose}
        />
      )}
      {children}
    </div>
  );
}
