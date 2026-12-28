import { useId } from "react";
import type { Ref } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import StarGlyph from "../../../shared/components/StarGlyph.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { DEFAULT_SORT, SORT_OPTIONS } from "../constants/sortOptions.ts";
import type { LoreSort } from "../constants/sortOptions.ts";
import { hasActiveFilters } from "../utils/catalogFilters.ts";
import type { CatalogFilters } from "../utils/catalogFilters.ts";
import { getCategory } from "../utils/getCategory.ts";

interface CatalogToolbarProps {
  count: number | null;
  filters: CatalogFilters;
  countRef: Ref<HTMLParagraphElement>;
  onRemoveQuery: () => void;
  onRemoveCategory: () => void;
  onClearAll: () => void;
  onSortChange: (sort: LoreSort) => void;
}

// count is null while the lore loads or failed to load. The page moves focus to countRef
// after a filter button disappears.
export default function CatalogToolbar({
  count,
  filters,
  countRef,
  onRemoveQuery,
  onRemoveCategory,
  onClearAll,
  onSortChange,
}: CatalogToolbarProps) {
  const sortId = useId();
  const category = filters.category ? getCategory(filters.category) : null;
  const hasFilters = hasActiveFilters(filters);
  const sortOption = SORT_OPTIONS.find((option) => option.value === filters.sort);
  const isDefaultSort = filters.sort === DEFAULT_SORT;

  return (
    <div className="catalog-toolbar">
      <div className="catalog-summary">
        {/* Stays mounted (empty while loading), so screen readers hear every new count */}
        <p ref={countRef} tabIndex={-1} role="status" className="catalog-count">
          {count !== null && (
            <>
              <strong>{count.toLocaleString("en-US")}</strong> {count === 1 ? "entry" : "entries"}
              {filters.q && <> for “<WriterText text={filters.q} />”</>}
              {category && <> in {category.label}</>}
              {!isDefaultSort && sortOption && <>, {sortOption.label.toLowerCase()}</>}
            </>
          )}
        </p>

        {hasFilters && (
          <ul aria-label="Active filters" className="catalog-active">
            {filters.q && (
              <li>
                <button type="button" onClick={onRemoveQuery} className="catalog-active-chip">
                  <span className="sr-only">Remove search </span>
                  <span className="catalog-active-chip-text">
                    “<WriterText text={filters.q} />”
                  </span>
                  <Icon name="close" size={14} />
                </button>
              </li>
            )}
            {category && (
              <li>
                <button type="button" onClick={onRemoveCategory} className="catalog-active-chip">
                  <span className="sr-only">Remove category </span>
                  <StarGlyph className={`catalog-active-chip-star ${category.starClassName}`} />
                  <span className="catalog-active-chip-text">{category.label}</span>
                  <Icon name="close" size={14} />
                </button>
              </li>
            )}
            <li>
              <button type="button" onClick={onClearAll} className="catalog-clear">
                Clear all
              </button>
            </li>
          </ul>
        )}
      </div>

      <div className="catalog-sort">
        <label htmlFor={sortId} className="catalog-sort-label">
          Sort
        </label>
        <select
          id={sortId}
          value={filters.sort}
          // Every option comes from SORT_OPTIONS, so the value is always a LoreSort
          onChange={(event) => onSortChange(event.target.value as LoreSort)}
          className="input catalog-sort-select"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
