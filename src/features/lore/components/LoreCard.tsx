import { Link } from "react-router";
import CoverImage from "../../../shared/components/CoverImage.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import StarGlyph from "../../../shared/components/StarGlyph.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getFirstLetter, getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import LorePlaceholder from "./LorePlaceholder.tsx";
import type { ProjectLoreEntry } from "../services/loreService.ts";
import { getCategory } from "../utils/getCategory.ts";
import "../../../shared/styles/creator-link.css";
import "../styles/lore-card.css";

const VISIBLE_TAGS = 3;

// Each list loads its own extras: a project's list has neither of these
export interface LoreCardEntry extends ProjectLoreEntry {
  author?: { display_name: string } | null;
  project?: { title: string; is_public?: boolean } | null;
}

interface LoreCardProps {
  entry: LoreCardEntry;
  variant?: "project" | "catalog";
  folderName?: string;
  isOwner?: boolean;
  showAuthor?: boolean;
}

// "Hidden" needs the project's is_public, which only a profile's lists load with the entry.
export default function LoreCard({
  entry,
  variant = "project",
  folderName,
  isOwner = false,
  showAuthor = true,
}: LoreCardProps) {
  const category = getCategory(entry.category);
  const isCatalog = variant === "catalog";
  const authorName = entry.author?.display_name ?? "Unknown creator";
  const tags = entry.tags ?? [];
  const shownTags = tags.slice(0, VISIBLE_TAGS);
  const hiddenTagCount = tags.length - shownTags.length;
  const isHidden = entry.is_public && entry.project?.is_public === false;

  return (
    <article className={isCatalog ? "card-interactive lore-card lore-card-catalog" : "card-interactive lore-card"}>
      <div className="lore-card-picture">
        {/* alt="" because the title right below already names the entry */}
        <CoverImage
          src={entry.image_url}
          alt=""
          placeholder={<LorePlaceholder seed={entry.id} category={entry.category} />}
        />
      </div>

      <div className={`lore-card-body ${category.starClassName}`}>
        <div className="lore-card-top">
          <span className={`badge ${category.badgeClassName}`}>
            <Icon name="star" size={10} className="lore-card-badge-star" />
            {category.label}
          </span>
          {isOwner && !entry.is_public && (
            <span className="lore-card-private">
              <Icon name="lock" size={12} />
              Private
            </span>
          )}
          {isOwner && isHidden && (
            <span className="lore-card-private lore-card-hidden">
              <Icon name="lock" size={12} />
              Hidden
              <span className="sr-only">: public, but its project is private</span>
            </span>
          )}
        </div>

        <h3 className="lore-card-title" {...getTextAttributes(entry.title)}>
          {/* Stretches over the whole card, picture included (see .card-link) */}
          <Link to={`/lore/${entry.id}`} className="card-link">
            {entry.title}
          </Link>
        </h3>

        {isCatalog && entry.project && (
          <p className="lore-card-world">
            <StarGlyph className="lore-card-world-star" />
            <span className="sr-only">World: </span>
            <span className="lore-card-world-name" {...getTextAttributes(entry.project.title)}>
              {entry.project.title}
            </span>
          </p>
        )}

        <p className="lore-card-excerpt" {...getTextAttributes(entry.description)}>
          {entry.description}
        </p>

        {isCatalog && shownTags.length > 0 && (
          <ul aria-label="Tags" className="lore-card-tags">
            {shownTags.map((tag) => (
              <li key={tag} className="lore-card-tag" {...getTextAttributes(tag)}>
                {tag}
              </li>
            ))}
            {hiddenTagCount > 0 && (
              <li className="lore-card-tag lore-card-tag-more">
                +{hiddenTagCount}
                <span className="sr-only"> more</span>
              </li>
            )}
          </ul>
        )}

        <div className="lore-card-foot">
          {isCatalog ? (
            showAuthor && (
              // Sits above the stretched title link, so it opens the profile, not the entry
              <Link to={`/profile/${entry.author_id}`} className="lore-card-author">
                <span className="creator-avatar" aria-hidden="true">
                  {getFirstLetter(authorName)}
                </span>
                <span className="sr-only">By </span>
                <span className="lore-card-author-name" {...getTextAttributes(authorName)}>
                  {authorName}
                </span>
              </Link>
            )
          ) : (
            <span className="lore-card-folder">
              <Icon name="folder" size={14} />
              {folderName ? <WriterText text={folderName} /> : "Unfiled"}
            </span>
          )}
          <span className="lore-card-appreciations">
            <Icon name="heart" size={14} />
            {entry.appreciation_count}
            <span className="sr-only"> {entry.appreciation_count === 1 ? "appreciation" : "appreciations"}</span>
          </span>
        </div>
      </div>
    </article>
  );
}
