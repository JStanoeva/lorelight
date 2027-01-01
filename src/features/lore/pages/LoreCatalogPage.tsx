import { useRef } from "react";
import { useSearchParams } from "react-router";
import EmptyState from "../../../shared/components/EmptyState.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import ListToolbar from "../../../shared/components/ListToolbar.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import ToolbarSelect from "../../../shared/components/ToolbarSelect.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import CatalogStory from "../components/CatalogStory.tsx";
import EmptyCatalogNotice from "../components/EmptyCatalogNotice.tsx";
import { CATALOG_LIMIT } from "../constants/catalog.ts";
import { SORT_OPTIONS } from "../constants/sortOptions.ts";
import { useLoreList } from "../hooks/useLoreList.ts";
import {
  getCatalogFilters,
  getCategoryOptions,
  hasActiveFilters,
  toCatalogSearchParams,
} from "../utils/catalogFilters.ts";
import type { CatalogFilters } from "../utils/catalogFilters.ts";
import "../styles/catalog.css";

export default function LoreCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = getCatalogFilters(searchParams);
  const { entries, isLoading, error, refetch } = useLoreList(filters, CATALOG_LIMIT);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const isCutOff = entries?.length === CATALOG_LIMIT;

  // The address remembers the filters. `replace`, or Back would undo a search letter by letter
  // instead of leaving the page.
  function changeFilters(changes: Partial<CatalogFilters>) {
    setSearchParams(toCatalogSearchParams({ ...filters, ...changes }), { replace: true });
  }

  // Both buttons disappear when pressed, so the focus moves to something that stays.
  // The sort is kept: it's a preference, not a filter.
  function handleClearFilters() {
    changeFilters({ q: "", category: "" });
    searchRef.current?.focus();
  }

  function handleRetry() {
    refetch();
    headingRef.current?.focus();
  }

  let status = "";
  if (entries && !isLoading) {
    status = `${isCutOff ? "The first " : ""}${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;
  }

  let content;

  if (error) {
    content = <ErrorMessage message={getErrorMessage(error)} onRetry={handleRetry} />;
  } else if (!entries) {
    content = <Loader label="Loading lore…" />;
  } else if (entries.length > 0) {
    content = (
      <>
        <ul className="catalog-stories" aria-busy={isLoading}>
          {entries.map((entry) => (
            <li key={entry.id}>
              <CatalogStory entry={entry} />
            </li>
          ))}
        </ul>
        {isCutOff && (
          <p className="catalog-limit">
            These are the first {CATALOG_LIMIT} entries. Search or choose a category to find more.
          </p>
        )}
      </>
    );
  } else if (isLoading || hasActiveFilters(filters)) {
    content = (
      <EmptyState title="No matches" text="Try another search or clear your filters.">
        <button type="button" onClick={handleClearFilters} className="btn btn-ghost">
          Clear filters
        </button>
      </EmptyState>
    );
  } else {
    content = <EmptyCatalogNotice />;
  }

  return (
    <div className="archive-page">
      <PageTitle title="Lore catalogue" />

      <div className="page-head">
        {/* tabIndex -1: it can take focus from code (after Try again), but isn't a Tab stop */}
        <h1 ref={headingRef} tabIndex={-1}>
          Lore catalogue
        </h1>
      </div>

      <ListToolbar
        searchLabel="Search by title, text or tag"
        query={filters.q}
        searchRef={searchRef}
        onQueryChange={(q) => changeFilters({ q })}
      >
        <ToolbarSelect
          label="Filter by category"
          icon="filter"
          value={filters.category}
          options={getCategoryOptions(filters.category)}
          onChange={(category) => changeFilters({ category })}
        />
        <ToolbarSelect
          label="Sort by"
          icon="sort"
          value={filters.sort}
          options={SORT_OPTIONS}
          onChange={(sort) => changeFilters({ sort })}
        />
      </ListToolbar>

      {/* Stays mounted (empty while loading), so screen readers hear every new count */}
      <p role="status" className="sr-only">
        {status}
      </p>
      {content}
    </div>
  );
}
