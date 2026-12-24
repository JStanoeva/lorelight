import { Link } from "react-router";
import LoreCard from "../../lore/components/LoreCard.tsx";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import Icon from "../../../shared/components/Icon.tsx";
import type { LoreFolder } from "../services/folderService.ts";
import { getNewEntryPath } from "../utils/projectContents.ts";

interface ProjectLoreSectionProps {
  projectId: string;
  entries: ProjectLoreEntry[];
  folders: LoreFolder[];
  isOwner: boolean;
}

export default function ProjectLoreSection({ projectId, entries, folders, isOwner }: ProjectLoreSectionProps) {
  const folderNames = Object.fromEntries(folders.map((folder) => [folder.id, folder.name]));

  return (
    <section className="ws-lore" aria-labelledby="ws-lore-heading">
      <div className="ws-lore-head">
        <h2 id="ws-lore-heading" className="ws-lore-title">
          Lore
        </h2>
        {isOwner && entries.length > 0 && (
          <Link to={getNewEntryPath(projectId)} className="btn btn-primary ws-lore-new">
            <Icon name="plus" />
            Add Lore
          </Link>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="ws-empty">
          <Icon name="star" size={28} className="ws-empty-star" />
          {isOwner ? (
            <>
              <p className="ws-empty-title">This world is waiting for its first story</p>
              <p className="ws-empty-text">Start with a character, a place or an old legend.</p>
              <Link to={getNewEntryPath(projectId)} className="btn btn-primary">
                <Icon name="plus" />
                Add your first lore entry
              </Link>
            </>
          ) : (
            <>
              <p className="ws-empty-title">No public lore here yet</p>
              <p className="ws-empty-text">This world&apos;s stories are still being written.</p>
            </>
          )}
        </div>
      ) : (
        <ul className="ws-grid">
          {entries.map((entry) => (
            <li key={entry.id}>
              <LoreCard
                entry={entry}
                folderName={entry.folder_id ? folderNames[entry.folder_id] : undefined}
                isOwner={isOwner}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
