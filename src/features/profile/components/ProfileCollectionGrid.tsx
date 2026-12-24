import PinCard from "../../constellation/components/PinCard.tsx";
import LoreCard from "../../lore/components/LoreCard.tsx";
import ProjectCard from "../../projects/components/ProjectCard.tsx";
import type { ProfileCollection } from "../constants/profileTabs.ts";
import type { ProfileItem } from "../hooks/useProfile.ts";
import "../../constellation/styles/constellation.css";

interface ProfileCollectionGridProps {
  collection: ProfileCollection;
  items: ProfileItem[];
  isOwner: boolean;
}

// Card titles are h3s: the grid always sits under an h2 (the tab panel's or a hidden one).
// Pins stay read-only even for the owner: Remove lives on My Constellation.
export default function ProfileCollectionGrid({ collection, items, isOwner }: ProfileCollectionGridProps) {
  // Only projects have lore_count and only saved entries have saved_at, so `in` tells them apart
  function renderCard(item: ProfileItem) {
    if ("lore_count" in item) {
      return <ProjectCard project={item} showVisibility={isOwner} headingLevel={3} />;
    }

    if ("saved_at" in item) {
      return <PinCard entry={item} isOwner={false} />;
    }

    return <LoreCard entry={item} variant="catalog" isOwner={isOwner} showAuthor={collection !== "lore"} />;
  }

  return (
    <ul className={collection === "constellation" ? "profile-grid profile-grid-pins" : "profile-grid"}>
      {items.map((item) => (
        <li key={item.id}>{renderCard(item)}</li>
      ))}
    </ul>
  );
}
