import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { loreService } from "../../lore/services/loreService.ts";
import type { LoreDetails, ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { getCopyTitle } from "../../lore/utils/copyTitle.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";
import { folderService } from "../services/folderService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { projectService } from "../services/projectService.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import { placeBeside, placeEntry } from "../utils/arrangement.ts";
import { getFolderErrorMessage } from "../utils/folderValidation.ts";
import {
  getFolderLabel,
  getFoldersInOrder,
  isArranged,
  sortEntries,
  withEntryOrder,
  withFolderOrder,
  withoutEntry,
  withoutFolder,
  withSavedEntry,
  withSavedFolder,
} from "../utils/projectContents.ts";
import type { ProjectData } from "./useProject.ts";

const PROJECT_GONE = "This project no longer exists.";
const FOLDER_GONE = "This folder no longer exists.";
const ENTRY_GONE = "This entry no longer exists.";
const STILL_SAVING = "Another change is still being saved. Try again in a moment.";

type OpenForm = { type: "rename"; id: string } | { type: "create"; parentId: string | null };

interface ProjectEditingOptions {
  project: ProjectDetails;
  folders: LoreFolder[];
  // As they stand on the page
  entries: ProjectLoreEntry[];
  order: EntryOrder;
  activeEntryId?: string;
  onOrderChange: (order: EntryOrder) => void;
  onProjectChange: (updater: (data: ProjectData) => ProjectData) => void;
  onEntryChange: (updater: (entry: LoreDetails) => LoreDetails) => void;
  onReveal: (folderId: string | null) => void;
}

// Everything the owner can change in the sidebar. A change is saved first and then shown, without
// loading the project again. The functions a form or a dialog waits for answer with a message to
// show, or "" when it's done; the others put it into `problem`.
export function useProjectEditing({
  project,
  folders,
  entries,
  order,
  activeEntryId,
  onOrderChange,
  onProjectChange,
  onEntryChange,
  onReveal,
}: ProjectEditingOptions) {
  const navigate = useNavigate();
  const [openForm, setOpenForm] = useState<OpenForm | null>(null);
  const [waitingId, setWaitingId] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  // The row a change ended at, and what screen readers hear. A new object each time, so the same
  // words are said again.
  const [arrival, setArrival] = useState({ id: "", message: "", count: 0 });

  // A form stood in the row, or the row was drawn anew somewhere else: then nothing has the focus
  useEffect(() => {
    const row = document.getElementById(`ws-${arrival.id}`);
    row?.scrollIntoView({ block: "nearest" });
    if (document.activeElement === document.body) {
      row?.focus();
    }
  }, [arrival]);

  function arrive(id: string, message = "") {
    setArrival(({ count }) => ({ id, message, count: count + 1 }));
  }

  // Closes the form that was saved, not another one opened while it was saving
  function finishForm(id: string, message = "") {
    setOpenForm((current) => (current === openForm ? null : current));
    arrive(id, message);
  }

  // One change at a time, because two orders saved at once could mix
  async function save(id: string, change: () => Promise<string | void>) {
    if (waitingId) {
      return STILL_SAVING;
    }

    setWaitingId(id);
    setProblem("");

    try {
      return (await change()) ?? "";
    } catch (error) {
      return getFolderErrorMessage(error);
    } finally {
      setWaitingId(null);
    }
  }

  function cancelForm() {
    if (openForm) {
      finishForm(openForm.type === "rename" ? openForm.id : (openForm.parentId ?? project.id));
    }
  }

  function renameProject(title: string) {
    return save(project.id, async () => {
      const saved = await projectService.renameProject(project.id, title);
      if (!saved) {
        return PROJECT_GONE;
      }

      onProjectChange((data) => ({ ...data, project: data.project && { ...data.project, ...saved } }));
      onEntryChange((entry) => ({ ...entry, project: entry.project && { ...entry.project, title: saved.title } }));
      finishForm(project.id, "Project renamed.");
    });
  }

  // An open entry has its own copy, which changes together with the project's list
  function showEntry(savedEntry: ProjectLoreEntry) {
    onProjectChange((data) => withSavedEntry(data, savedEntry));
    onEntryChange((entry) => (entry.id === savedEntry.id ? { ...entry, ...savedEntry } : entry));
  }

  function renameEntry(id: string, title: string) {
    return save(id, async () => {
      const saved = await loreService.renameLore(id, title);
      if (!saved) {
        return ENTRY_GONE;
      }

      showEntry(saved);
      finishForm(id, "Entry renamed.");
    });
  }

  function moveEntry(id: string, folderId: string | null) {
    return save(id, async () => {
      const saved = await loreService.moveLore(id, folderId);
      if (!saved) {
        return ENTRY_GONE;
      }

      showEntry(saved);
      onReveal(folderId);
      arrive(id, `Moved to ${getFolderLabel(folders, folderId) || "Unfiled"}.`);
    });
  }

  // Puts an entry right before or after another one in the same folder
  async function arrangeEntry(id: string, targetId: string, isAfter: boolean) {
    const folderId = entries.find((entry) => entry.id === targetId)?.folder_id;
    const shownIds = entries.filter((entry) => entry.folder_id === folderId).map((entry) => entry.id);
    // Lore that was never arranged keeps the order it's seen in
    const allEntries = isArranged(entries) ? sortEntries(entries, "manual") : entries;
    const ids = placeEntry(allEntries.map((entry) => entry.id), shownIds, id, targetId, isAfter);

    const message = await save(id, async () => {
      await loreService.setLoreOrder(project.id, ids);
      onProjectChange((data) => withEntryOrder(data, ids));
      onOrderChange("manual");

      const place = placeBeside(shownIds, id, targetId, isAfter).indexOf(id) + 1;
      const news = order === "manual" ? "" : " The lore is in manual order now.";
      arrive(id, `Moved to place ${place} of ${shownIds.length}.${news}`);
    });
    setProblem(message);
  }

  // Always private, whatever the first one is. It opens for writing.
  async function duplicateEntry(id: string) {
    const message = await save(id, async () => {
      const source = await loreService.getLoreById(id);
      if (!source) {
        return ENTRY_GONE;
      }

      const { project_id, folder_id, category, description, tags, image_url } = source;
      const title = getCopyTitle(source.title, entries.map((entry) => entry.title));
      const copy = await loreService.createLore(
        { project_id, folder_id, title, category, description, tags, image_url, is_public: false },
        source.author_id,
      );
      navigate(`/lore/${copy.id}/edit`);
    });
    setProblem(message);
  }

  function handleEntryDeleted(id: string, title: string) {
    onProjectChange((data) => withoutEntry(data, id));
    if (id === activeEntryId) {
      navigate(`/projects/${project.id}`);
    }
    arrive("tree", `Deleted the entry “${title}”.`);
  }

  function createFolder(name: string, parentId: string | null) {
    return save(parentId ?? project.id, async () => {
      const saved = await folderService.createFolder(project.id, name, parentId);
      onProjectChange((data) => withSavedFolder(data, saved));
      finishForm(saved.id, "Folder created.");
    });
  }

  function renameFolder(id: string, name: string) {
    return save(id, async () => {
      const saved = await folderService.renameFolder(id, name);
      if (!saved) {
        return FOLDER_GONE;
      }

      onProjectChange((data) => withSavedFolder(data, saved));
      finishForm(id, "Folder renamed.");
    });
  }

  function moveFolder(id: string, parentId: string | null) {
    return save(id, async () => {
      const saved = await folderService.moveFolder(id, parentId);
      if (!saved) {
        return FOLDER_GONE;
      }

      onProjectChange((data) => withSavedFolder(data, saved));
      if (parentId) {
        onReveal(parentId);
      }
      arrive(id, `Moved to ${getFolderLabel(folders, parentId) || "the top level"}.`);
    });
  }

  // Puts a folder right before or after another one that stands beside it
  async function arrangeFolder(id: string, targetId: string, isAfter: boolean) {
    const ids = placeBeside(getFoldersInOrder(folders).map((folder) => folder.id), id, targetId, isAfter);

    const message = await save(id, async () => {
      await folderService.setFolderOrder(project.id, ids);
      onProjectChange((data) => withFolderOrder(data, ids));
      arrive(id, "Folder moved.");
    });
    setProblem(message);
  }

  // `id`: the folder whose menu it was chosen in
  async function sortFoldersByName(id: string) {
    const message = await save(id, async () => {
      await folderService.setFolderOrder(project.id, []);
      onProjectChange((data) => withFolderOrder(data, []));
      arrive(id, "Folders sorted by name.");
    });
    setProblem(message);
  }

  // Its subfolders move up, and the database may number one whose name is taken there
  async function loadFolderNames() {
    try {
      const savedFolders = await folderService.getFoldersByProject(project.id);
      onProjectChange((data) => ({ ...data, folders: savedFolders }));
    } catch {
      // Only that number is missing until the project is loaded again
    }
  }

  function deleteFolder(folder: LoreFolder) {
    return save(folder.id, async () => {
      const deleted = await folderService.deleteFolder(folder.id);
      if (!deleted) {
        return FOLDER_GONE;
      }

      onProjectChange((data) => withoutFolder(data, folder.id));
      arrive("tree", `Deleted the folder “${folder.name}”.`);
      if (folders.some((item) => item.parent_id === folder.id)) {
        loadFolderNames();
      }
    });
  }

  return {
    openForm,
    waitingId,
    problem,
    arrival,
    openRename: (id: string) => setOpenForm({ type: "rename", id }),
    openCreate: (parentId: string | null) => setOpenForm({ type: "create", parentId }),
    closeForm: () => setOpenForm(null),
    cancelForm,
    clearProblem: () => setProblem(""),
    renameProject,
    renameEntry,
    moveEntry,
    arrangeEntry,
    duplicateEntry,
    handleEntryDeleted,
    createFolder,
    renameFolder,
    moveFolder,
    arrangeFolder,
    sortFoldersByName,
    deleteFolder,
  };
}

export type ProjectEditing = ReturnType<typeof useProjectEditing>;
