import { Link } from "react-router";
import CreatorLink from "../../../shared/components/CreatorLink.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { PublicLoreEntry } from "../services/loreService.ts";
import CategoryLabel from "./CategoryLabel.tsx";
import LorePicture from "./LorePicture.tsx";

// An entry in the catalogue: its first lines invite to read on
export default function CatalogStory({ entry }: { entry: PublicLoreEntry }) {
  const { title, excerpt, project, appreciation_count: count } = entry;

  return (
    <article className="catalog-story">
      <div className="catalog-story-opening">
        <div>
          <CategoryLabel value={entry.category} />
          <h2 className="catalog-story-title" {...getTextAttributes(title)}>
            {/* .card-link stretches the link over the whole entry */}
            <Link to={`/lore/${entry.id}`} className="card-link">
              {title}
            </Link>
          </h2>
          <Link to={`/projects/${project.id}`} className="catalog-story-world" {...getTextAttributes(project.title)}>
            <span className="sr-only">Project: </span>
            {project.title}
          </Link>
        </div>
        <div className="catalog-story-picture">
          <LorePicture entry={entry} sizes="9rem" />
        </div>
      </div>

      {excerpt && (
        <>
          <p className="catalog-story-excerpt" {...getTextAttributes(excerpt)}>
            {excerpt}
          </p>
          <Link to={`/lore/${entry.id}`} className="catalog-story-more" aria-label={`Read more about ${title}`}>
            Read more
            <Icon name="arrowRight" size={15} />
          </Link>
        </>
      )}

      <div className="catalog-story-foot">
        <CreatorLink userId={entry.author_id} profile={entry.author} hasHandle={false} />
        <span className="catalog-story-hearts">
          <Icon name={entry.is_appreciated ? "heartFilled" : "heart"} size={16} />
          {count.toLocaleString("en-US")}
          <span className="sr-only">
            {count === 1 ? " appreciation" : " appreciations"}
            {entry.is_appreciated && ", one of them yours"}
          </span>
        </span>
      </div>
    </article>
  );
}
