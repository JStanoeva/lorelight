import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import Dialog from "../../../../shared/components/Dialog.tsx";
import ErrorMessage from "../../../../shared/components/ErrorMessage.tsx";
import Icon from "../../../../shared/components/Icon.tsx";
import WriterText from "../../../../shared/components/WriterText.tsx";
import { getErrorMessage } from "../../../../shared/utils/getErrorMessage.ts";
import { isComposing } from "../../../../shared/utils/isComposing.ts";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";
import { useLinkableLore } from "../../hooks/useLinkableLore.ts";
import type { LinkedLore } from "../../services/loreService.ts";
import { getCategory } from "../../utils/getCategory.ts";
import { getLinkChoices } from "../../utils/linkChoices.ts";
import { isEffectivelyPublic } from "../../utils/visibility.ts";
import "../../../../shared/styles/list-toolbar.css";

interface LinkDialogProps {
  entry: { id: string; author_id: string; project_id: string };
  onChoose: (lore: LinkedLore) => void;
  onClose: () => void;
}

// One press on an entry chooses it
export default function LinkDialog({ entry, onChoose, onClose }: LinkDialogProps) {
  const [searchText, setSearchText] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const { ownLore, otherLore, error, isLoading, isSearching, refetch } = useLinkableLore(entry.author_id, searchText);
  const choices = [...getLinkChoices(ownLore, entry, searchText), ...otherLore];

  // After Dialog has opened, which gives the focus to its ✕
  useEffect(() => searchRef.current?.focus(), []);

  function handleSearchKeyDown(event: KeyboardEvent) {
    if ((event.key === "Enter" || event.key === "ArrowDown") && !isComposing(event)) {
      event.preventDefault();
      listRef.current?.querySelector("button")?.focus();
    }
  }

  function handleListKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      const buttons = [...(listRef.current?.querySelectorAll("button") ?? [])];
      const next = buttons.findIndex((button) => button === document.activeElement) + step;
      (next < 0 ? searchRef.current : buttons[next])?.focus();
    }
  }

  function choose(event: MouseEvent<HTMLButtonElement>, lore: LinkedLore) {
    event.currentTarget.closest("dialog")?.close();
    onChoose(lore);
  }

  let status = "";
  if (choices.length > 0) {
    status = choices.length === 1 ? "1 entry" : `${choices.length} entries`;
  } else if (!error) {
    status = isLoading || isSearching ? "Looking for entries…" : "No matching entries.";
  }

  return (
    <Dialog title="Link to entry" isLong onClose={onClose}>
      <label className="list-search link-search">
        <Icon name="search" size={19} />
        <input
          ref={searchRef}
          type="search"
          aria-label="Search by title or project"
          placeholder="Search by title or project"
          autoComplete="off"
          spellCheck={false}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          onKeyDown={handleSearchKeyDown}
          {...getTextAttributes(searchText)}
        />
      </label>

      {Boolean(error) && (
        <div className="mt-4">
          <ErrorMessage message={getErrorMessage(error)} onRetry={refetch} />
        </div>
      )}
      {/* The list itself shows how many there are */}
      <p role="status" className={choices.length > 0 ? "sr-only" : "link-status"}>
        {status}
      </p>
      {choices.length > 0 && (
        <ul ref={listRef} className="link-choices" onKeyDown={handleListKeyDown}>
          {choices.map((lore) => (
            <li key={lore.id}>
              <button type="button" onClick={(event) => choose(event, lore)}>
                <Icon name={getCategory(lore.category).icon} size={18} />
                <span>
                  <strong>
                    <WriterText text={lore.title} />
                  </strong>
                  <small>
                    <WriterText text={lore.project.title} />
                    {!isEffectivelyPublic(lore) && " · Private"}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="field-hint mt-4">
        Readers see only the name you placed here if they can&apos;t open the entry.
      </p>
    </Dialog>
  );
}
