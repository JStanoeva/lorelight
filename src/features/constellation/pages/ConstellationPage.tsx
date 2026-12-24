import { useSearchParams } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import { getCategoryFilter } from "../../lore/utils/catalogFilters.ts";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import ConstellationBoard from "../components/ConstellationBoard.tsx";
import ConstellationHero from "../components/ConstellationHero.tsx";
import { useConstellation } from "../hooks/useConstellation.ts";
import { constellationService } from "../services/constellationService.ts";

export default function ConstellationPage() {
  const { user } = useAuth();
  const { entries, isLoading, error, refetch, removeEntry } = useConstellation(user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const category = getCategoryFilter(searchParams);

  // AuthGuard lets only logged-in users in, but the type can't know that
  if (!user) {
    return null;
  }

  const ownerId = user.id;

  // Every change is a new history entry; the same category again would only add a duplicate
  function handleCategoryChange(nextCategory: string) {
    if (nextCategory === category) {
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    if (nextCategory) {
      nextParams.set("category", nextCategory);
    } else {
      nextParams.delete("category");
    }
    setSearchParams(nextParams);
  }

  function handleRemove(loreId: string) {
    return constellationService.unsaveLore(loreId, ownerId);
  }

  return (
    <div className="constellation-page">
      <PageTitle title="My Constellation" />
      <div className="constellation-sky" aria-hidden="true" />
      <ConstellationHero />
      <ConstellationBoard
        entries={entries}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        isOwner
        ownerId={ownerId}
        category={category}
        onCategoryChange={handleCategoryChange}
        onRemove={handleRemove}
        onRemoved={removeEntry}
      />
    </div>
  );
}
