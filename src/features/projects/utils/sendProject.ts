import type { ProjectDetails, SavedProject } from "../services/projectService.ts";
import type { ProjectQuestion } from "./projectDraft.ts";
import type { ProjectPayload, ProjectWords } from "./projectValidation.ts";

const TRIES_MAX = 4;

// What the page has that sends its changes, always as it is right now
export interface ProjectPage {
  // What can be saved, and the version it goes over
  getWork: () => { project: ProjectDetails; changes: Partial<ProjectWords> };
  // Kept until there's an answer
  addSent: (changes: Partial<ProjectPayload>) => void;
  // The page goes on over this version. Answers with what its writer has to decide first. "news":
  // something new stands on the page.
  onFollow: (project: ProjectDetails) => ProjectQuestion | "news";
  // An answer got lost, maybe to a choice alone. Then it's looked up how the project is saved.
  isUnsure: () => boolean;
  // Then another one has taken over, or nobody is logged in any more
  isStopped: () => boolean;
}

interface ProjectServer {
  // Null when that version isn't the newest one any more, or the project is gone
  saveProject: (project: ProjectDetails, changes: Partial<ProjectPayload>) => Promise<SavedProject | null>;
  getLatestProject: (project: ProjectDetails) => Promise<ProjectDetails | null>;
}

export type ProjectAnswer =
  | { type: "saved"; project: SavedProject }
  // `isSaved`: an earlier save had arrived, only its answer hadn't
  | { type: "nothing"; isSaved: boolean }
  | { type: "stopped" }
  // The project was deleted
  | { type: "gone" }
  // Nothing is sent until the writer has answered the page's question, or looked at what's new
  | { type: "question" };

// Sends what has changed, and never writes over something that wasn't seen here. `choice`: something
// the writer decided on top, like making the project public.
export async function sendProject(
  page: ProjectPage,
  server: ProjectServer,
  choice: Partial<ProjectPayload> = {},
): Promise<ProjectAnswer> {
  let isUnsure = page.isUnsure();
  let isSaved = false;

  for (let count = 0; count < TRIES_MAX; count += 1) {
    const { project, changes: words } = page.getWork();
    const changes = { ...words, ...choice };
    const hasChanges = Object.keys(changes).length > 0;
    if (!hasChanges && !isUnsure) return { type: "nothing", isSaved };

    if (hasChanges) {
      page.addSent(changes);
      const saved = await server.saveProject(project, changes);
      if (page.isStopped()) return { type: "stopped" };
      if (saved) return { type: "saved", project: saved };
    }
    isUnsure = false;

    const latest = await server.getLatestProject(project);
    if (page.isStopped()) return { type: "stopped" };
    if (!latest) return { type: "gone" };

    const question = page.onFollow(latest);
    // Nobody publishes what they haven't seen. Private can be chosen at any time.
    const isOpen = question === "news" ? choice.is_public === true : question && choice.is_public !== false;
    if (isOpen) return { type: "question" };
    isSaved ||= hasChanges;
  }

  throw new Error("The project changes faster than it can be saved.");
}
