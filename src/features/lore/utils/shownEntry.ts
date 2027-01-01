import type { LoreDetails, ProjectLoreEntry } from "../services/loreService.ts";

export function isNewer(entry: { updated_at: string }, other: { updated_at: string }) {
  return Date.parse(entry.updated_at) > Date.parse(other.updated_at);
}

// The project whose sidebar stands beside the entry
interface ListedProject {
  project: (LoreDetails["project"] & { owner: LoreDetails["author"] }) | null;
  entries: ProjectLoreEntry[];
}

// What an entry's page can show right away: the words from an earlier visit with what the sidebar
// knows about them, or without such words (`areWordsMissing`) what the sidebar knows alone
export function getShownEntry(
  entryId: string | undefined,
  entry: LoreDetails | null,
  isRefreshing: boolean,
  { project, entries }: ListedProject,
): { entry: LoreDetails | null; areWordsMissing: boolean } {
  if (!project || (entry && entry.project_id !== project.id)) {
    return { entry, areWordsMissing: false };
  }

  const listed = entries.find(({ id }) => id === entryId);
  if (!listed) {
    // Deleted in the sidebar since the earlier visit, or it was never in there
    return { entry: isRefreshing ? null : entry, areWordsMissing: false };
  }

  const { id, title, is_public, updated_at } = project;
  const ownProject = { id, title, is_public, updated_at };
  if (entry) {
    // Renamed or moved in the sidebar. The words keep their own date: saving asks for newer ones.
    const news = isNewer(listed, entry) ? { ...listed, updated_at: entry.updated_at } : null;
    return { entry: { ...entry, ...news, project: ownProject }, areWordsMissing: false };
  }

  if (!isRefreshing) {
    return { entry: null, areWordsMissing: false };
  }

  return {
    entry: {
      ...listed,
      // They stand below the words
      tags: [],
      description: "",
      body: null,
      whole: null,
      appreciation_count: 0,
      author: project.owner,
      project: ownProject,
      folder: null,
    },
    areWordsMissing: true,
  };
}
