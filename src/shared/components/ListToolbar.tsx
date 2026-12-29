import type { ReactNode, Ref } from "react";
import { getTextAttributes } from "../utils/writingSystem.ts";
import Icon from "./Icon.tsx";
import "../styles/list-toolbar.css";

interface ListToolbarProps {
  searchLabel: string;
  query: string;
  searchRef?: Ref<HTMLInputElement>;
  onQueryChange: (query: string) => void;
  // What stands on the other side: ToolbarSelect, ViewSwitch
  children: ReactNode;
}

// The row above a list: a search that filters while you type, and the ways to order the list
export default function ListToolbar({ searchLabel, query, searchRef, onQueryChange, children }: ListToolbarProps) {
  return (
    <search className="list-toolbar">
      <label className="list-search">
        <Icon name="search" size={19} />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={searchLabel}
          aria-label={searchLabel}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          {...getTextAttributes(query)}
        />
      </label>
      <div className="list-tools">{children}</div>
    </search>
  );
}
