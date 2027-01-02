import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import CategoryLabel from "../../lore/components/CategoryLabel.tsx";
import LorePicture from "../../lore/components/LorePicture.tsx";
import type { SavedEntry } from "../services/constellationService.ts";
import UnsaveButton from "./UnsaveButton.tsx";
import "../styles/pin-star.css";
import "../styles/pin-card.css";

interface PinCardProps {
  entry: SavedEntry;
  headingLevel?: 2 | 3;
  isLit?: boolean;
  // Missing for everybody but the one who saved it: the star is then only a picture
  onRemove?: (entryId: string) => Promise<void>;
}

export default function PinCard({ entry, headingLevel = 2, isLit, onRemove }: PinCardProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <article className="pin-card" data-lit={isLit || undefined}>
      {onRemove ? (
        <UnsaveButton entry={entry} onRemove={onRemove} />
      ) : (
        <span className="pin-star" data-star="true">
          <Icon name="starFiveFilled" size={19} />
        </span>
      )}

      <div className="pin-card-picture">
        <LorePicture entry={entry} sizes="17rem" />
      </div>
      <CategoryLabel value={entry.category} />
      <Heading className="pin-card-title" {...getTextAttributes(entry.title)}>
        {/* .card-link stretches the link over the whole card */}
        <Link to={`/lore/${entry.id}`} className="card-link">
          {entry.title}
        </Link>
      </Heading>
      <p className="pin-card-project" {...getTextAttributes(entry.project.title)}>
        {entry.project.title}
      </p>
    </article>
  );
}
