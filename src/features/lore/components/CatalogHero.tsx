import type { Ref } from "react";
import CatalogSearchForm from "./CatalogSearchForm.tsx";
import CatalogSky from "./CatalogSky.tsx";

interface CatalogHeroProps {
  query: string;
  searchInputRef: Ref<HTMLInputElement>;
  onSearch: (text: string) => void;
}

export default function CatalogHero({ query, searchInputRef, onSearch }: CatalogHeroProps) {
  return (
    <section className="page-hero catalog-hero" aria-labelledby="catalog-title">
      <CatalogSky />

      <div className="catalog-hero-content site-column">
        <p className="page-hero-eyebrow">Public lore from every world</p>
        <h1 id="catalog-title" className="page-hero-title">
          Lore Catalog
        </h1>
        <CatalogSearchForm
          key={query}
          initialQuery={query}
          inputRef={searchInputRef}
          onSearch={onSearch}
        />
      </div>
    </section>
  );
}
