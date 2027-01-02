import { Link } from "react-router";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import CategoryLabel from "../../lore/components/CategoryLabel.tsx";
import LorePicture from "../../lore/components/LorePicture.tsx";
import type { SavedEntry } from "../services/constellationService.ts";
import UnsaveButton from "./UnsaveButton.tsx";
import "../styles/pin-card.css";

interface PinCardProps {
  entry: SavedEntry;
  isLit: boolean;
  onRemove: (entryId: string) => Promise<void>;
}

export default function PinCard({ entry, isLit, onRemove }: PinCardProps) {
  return (
    <article className="pin-card" data-lit={isLit || undefined}>
      <UnsaveButton entry={entry} onRemove={onRemove} />

      <div className="pin-card-picture">
        <LorePicture entry={entry} sizes="17rem" />
      </div>
      <CategoryLabel value={entry.category} />
      <h2 className="pin-card-title" {...getTextAttributes(entry.title)}>
        {/* .card-link stretches the link over the whole card */}
        <Link to={`/lore/${entry.id}`} className="card-link">
          {entry.title}
        </Link>
      </h2>
      <p className="pin-card-project" {...getTextAttributes(entry.project.title)}>
        {entry.project.title}
      </p>
    </article>
  );
}
