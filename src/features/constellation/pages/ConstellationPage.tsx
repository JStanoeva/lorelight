import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import EmptyState from "../../../shared/components/EmptyState.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import ListToolbar from "../../../shared/components/ListToolbar.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import ToolbarSelect from "../../../shared/components/ToolbarSelect.tsx";
import ViewSwitch from "../../../shared/components/ViewSwitch.tsx";
import type { IconName } from "../../../shared/constants/icons.ts";
import { useViewChoice } from "../../../shared/hooks/useViewChoice.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import LoreListItem from "../../lore/components/LoreListItem.tsx";
import { getCatalogFilters, getCategoryOptions, toCatalogSearchParams } from "../../lore/utils/catalogFilters.ts";
import type { CatalogFilters } from "../../lore/utils/catalogFilters.ts";
import ConstellationLoading from "../components/ConstellationLoading.tsx";
import PinBoard from "../components/PinBoard.tsx";
import UnsaveButton from "../components/UnsaveButton.tsx";
import { SAVED_SORTS } from "../constants/savedSorts.ts";
import { useConstellation } from "../hooks/useConstellation.ts";
import { constellationService } from "../services/constellationService.ts";
import { findSavedEntries, getSavedCountText } from "../utils/savedEntries.ts";

type ConstellationView = "board" | "list";

const VIEWS: { value: ConstellationView; label: string; icon: IconName }[] = [
  { value: "board", label: "Star board", icon: "constellation" },
  { value: "list", label: "List view", icon: "list" },
];

export default function ConstellationPage() {
  const { user } = useAuth();
  const { entries, isLoading, error, refetch, removeEntry } = useConstellation(user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useViewChoice<ConstellationView>("constellation-view", ["board", "list"]);
  const [removedTitle, setRemovedTitle] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // AuthGuard lets only logged-in users in, but the type can't know that
  if (!user) {
    return null;
  }

  const userId = user.id;
  const filters = getCatalogFilters(searchParams);
  const shownEntries = findSavedEntries(entries, filters);

  // The address remembers the filters. `replace`, or Back would undo a search letter by letter
  // instead of leaving the page.
  function changeFilters(changes: Partial<CatalogFilters>) {
    setSearchParams(toCatalogSearchParams({ ...filters, ...changes }), { replace: true });
    setRemovedTitle("");
  }

  // Both buttons disappear when pressed, so the focus moves to something that stays
  function handleClearFilters() {
    changeFilters({ q: "", category: "" });
    searchRef.current?.focus();
  }

  function handleRetry() {
    refetch();
    headingRef.current?.focus();
  }

  // Runs while the entry is still on the page. Its neighbour's title gets the focus, not its star:
  // pressing Enter twice would take out two entries.
  function moveFocusFrom(entryId: string) {
    const focused = document.activeElement;
    const item = focused?.closest("li");
    if (!item || !resultsRef.current?.contains(item) || !item.querySelector(`[href="/lore/${entryId}"]`)) {
      return;
    }

    const neighbour = item.nextElementSibling ?? item.previousElementSibling;
    const link = neighbour?.querySelector<HTMLElement>(".card-link") ?? headingRef.current;
    // The next one moves up into its place, so the page doesn't have to scroll there
    link?.focus({ preventScroll: neighbour === item.nextElementSibling });
  }

  async function handleRemove(entryId: string) {
    await constellationService.unsaveLore(entryId, userId);
    moveFocusFrom(entryId);
    setRemovedTitle(entries.find(({ id }) => id === entryId)?.title ?? "");
    removeEntry(entryId);
  }

  let status = "";
  if (!isLoading && !error) {
    status = `${removedTitle && `${removedTitle} is no longer in your constellation. `}${getSavedCountText(shownEntries.length)}`;
  }

  let content;

  if (isLoading) {
    content = <ConstellationLoading />;
  } else if (error) {
    content = <ErrorMessage message={getErrorMessage(error)} onRetry={handleRetry} />;
  } else if (entries.length === 0) {
    content = (
      <EmptyState title="Your board is empty" text="Open an entry in the catalogue and save it here.">
        <Link to="/lore" className="btn btn-ghost">
          Explore the catalogue
        </Link>
      </EmptyState>
    );
  } else if (shownEntries.length === 0) {
    content = (
      <EmptyState title="No matches" text="Try another search or clear your filters.">
        <button type="button" onClick={handleClearFilters} className="btn btn-ghost">
          Clear filters
        </button>
      </EmptyState>
    );
  } else if (view === "board") {
    content = <PinBoard entries={shownEntries} ownerId={userId} onRemove={handleRemove} />;
  } else {
    content = (
      <ul className="lore-items">
        {shownEntries.map((entry) => (
          <li key={entry.id}>
            <LoreListItem entry={entry}>
              <UnsaveButton entry={entry} onRemove={handleRemove} />
            </LoreListItem>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="archive-page">
      <PageTitle title="My constellation" />

      <div className="page-head">
        {/* tabIndex -1: it can take focus from code (after Try again), but isn't a Tab stop */}
        <h1 ref={headingRef} tabIndex={-1}>
          My constellation
        </h1>
      </div>

      <ListToolbar
        searchLabel="Search saved lore"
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
          options={SAVED_SORTS}
          onChange={(sort) => changeFilters({ sort })}
        />
        <ViewSwitch value={view} options={VIEWS} onChange={setView} />
      </ListToolbar>

      {/* Stays mounted (empty while loading), so screen readers hear every new count */}
      <p role="status" className="sr-only">
        {status}
      </p>
      <div ref={resultsRef}>{content}</div>
    </div>
  );
}
