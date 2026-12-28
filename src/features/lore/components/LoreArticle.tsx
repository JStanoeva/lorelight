import type { Ref } from "react";
import { getTextAttributes, startsWithEuropeanLetter } from "../../../shared/utils/writingSystem.ts";
import type { AppreciationChange } from "../../appreciation/utils/appreciationCount.ts";
import type { LoreDetails } from "../services/loreService.ts";
import LoreActions from "./LoreActions.tsx";
import LoreHeader from "./LoreHeader.tsx";
import "../styles/lore-details.css";

interface LoreArticleProps {
  headingRef: Ref<HTMLHeadingElement>;
  entry: LoreDetails;
  folderName: string | null;
  isOwner: boolean;
  onDeleted: () => void;
  onAppreciationChange: (change: AppreciationChange) => void;
}

export default function LoreArticle({
  headingRef,
  entry,
  folderName,
  isOwner,
  onDeleted,
  onAppreciationChange,
}: LoreArticleProps) {
  const tags = entry.tags ?? [];
  const textAttributes = getTextAttributes(entry.description);
  // Not for a quote mark or a digit, nor for scripts whose letters join or stack
  const hasDropCap = textAttributes.dir === "ltr" && startsWithEuropeanLetter(entry.description);

  return (
    <article className="lore-details">
      <LoreHeader headingRef={headingRef} entry={entry} folderName={folderName} />
      <LoreActions
        entry={entry}
        isOwner={isOwner}
        onDeleted={onDeleted}
        onAppreciationChange={onAppreciationChange}
      />

      <div className="lore-reading">
        <p className={hasDropCap ? "lore-text has-drop-cap" : "lore-text"} {...textAttributes}>
          {entry.description}
        </p>

        {tags.length > 0 && (
          <div className="lore-tags">
            <h2 className="lore-label">Tags</h2>
            <ul className="lore-tag-list">
              {tags.map((tag) => (
                <li key={tag} className="lore-tag" {...getTextAttributes(tag)}>
                  <span aria-hidden="true">#</span>
                  {tag}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}
