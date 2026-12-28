import { useId, useState } from "react";
import type { Ref, SubmitEvent } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import { SEARCH_TERM_MAX } from "../utils/searchTerm.ts";

interface CatalogSearchFormProps {
  initialQuery: string;
  inputRef: Ref<HTMLInputElement>;
  onSearch: (text: string) => void;
}

// The parent remounts this form with key={q}, so a new q needs no state-syncing effect.
export default function CatalogSearchForm({ initialQuery, inputRef, onSearch }: CatalogSearchFormProps) {
  const [text, setText] = useState(initialQuery);
  const inputId = useId();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(text);
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="catalog-search">
      {/* Starts with the placeholder's words so voice control users can say what they see */}
      <label htmlFor={inputId} className="sr-only">
        Search titles, text, tags of public lore
      </label>
      <Icon name="search" size={20} className="catalog-search-icon" />
      <input
        ref={inputRef}
        id={inputId}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search titles, text, tags"
        maxLength={SEARCH_TERM_MAX}
        autoComplete="off"
        enterKeyHint="search"
        className="catalog-search-input"
        {...getTextAttributes(text)}
      />
      <button type="submit" className="btn btn-primary catalog-search-button">
        Search
      </button>
    </form>
  );
}
