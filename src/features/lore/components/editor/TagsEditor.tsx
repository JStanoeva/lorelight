import type { ChangeEvent, FocusEvent } from "react";
import InlineText from "../../../../shared/components/InlineText.tsx";
import WriterText from "../../../../shared/components/WriterText.tsx";
import { parseTags } from "../../utils/tags.ts";

interface TagsEditorProps {
  value: string;
  error?: string;
  isLocked: boolean;
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur: (event: FocusEvent<HTMLTextAreaElement>) => void;
}

// The tags as readers see them. They turn into one line of text while they're written.
export default function TagsEditor({ value, error, isLocked, onChange, onBlur }: TagsEditorProps) {
  const tags = parseTags(value);

  return (
    <div className={tags.length > 0 && !error ? "tags-editor has-tags" : "tags-editor"}>
      <div className="lore-tags" aria-hidden="true">
        {tags.map((tag) => (
          <span key={tag}>
            #<WriterText text={tag} />
          </span>
        ))}
      </div>
      <div>
        <InlineText
          label="Tags, separated by commas"
          name="tagsText"
          placeholder="Add tags, separated by commas"
          value={value}
          limit={Infinity}
          isOneLine
          readOnly={isLocked}
          autoComplete="off"
          spellCheck={false}
          onChange={onChange}
          onBlur={onBlur}
          error={error}
        />
      </div>
    </div>
  );
}
