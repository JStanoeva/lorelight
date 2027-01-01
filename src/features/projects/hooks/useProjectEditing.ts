import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { loreService } from "../../lore/services/loreService.ts";
import type { LoreDetails, ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { getCopyTitle } from "../../lore/utils/copyTitle.ts";
import { getEntryTitle } from "../../lore/utils/entryTitle.ts";
import { withHiddenFields } from "../../lore/utils/loreBody.ts";
import { NEW_LORE } from "../../lore/utils/loreChanges.ts";
import { isObject } from "../../lore/utils/readJson.ts";
import { waitForSave } from "../../../shared/utils/autosaver.ts";
import { getDraftKey } from "../../../shared/utils/editDraft.ts";
import { forgetEdits } from "../../../shared/utils/forgetEdits.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";
import { folderService } from "../services/folderService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { projectService } from "../services/projectService.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import { placeBeside, placeEntry } from "../utils/arrangement.ts";
import type { Destination, DragItem, Drop } from "../utils/dropTarget.ts";
import { getFolderErrorMessage } from "../utils/folderValidation.ts";
import {
  getFolderLabel,
  getFoldersInOrder,
  isArranged,
  sortEntries,
  withEntryOrder,
  withFolderOrder,
  withNewEntry,
  withoutEntry,
  withoutFolder,
  withSavedEntry,
  withSavedFolder,
  withSavedProject,
} from "../utils/projectContents.ts";
import type { ProjectData } from "./useProject.ts";

const PROJECT_GONE = "This project no longer exists.";
const FOLDER_GONE = "This folder no longer exists.";
const ENTRY_GONE = "This entry no longer exists.";
// What `waitingId` is while a new entry is made, which has no id yet
export const NEW_ENTRY = "new-entry";

const SAVE_WAIT_MS = 5000;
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
      // A title that's still on its way from the page is older than this one
      await waitForSave(getDraftKey(project.owner_id, "projects", project.id), SAVE_WAIT_MS);
      const saved = await projectService.renameProject(project.id, title);
      if (!saved) {
        return PROJECT_GONE;
      }

      onProjectChange((data) => withSavedProject(data, saved));
      const { id, title: savedTitle, is_public, updated_at } = saved;
      onEntryChange((entry) => ({ ...entry, project: { id, title: savedTitle, is_public, updated_at } }));
      finishForm(project.id, "Project renamed.");
    });
  }

  // An open entry has its own copy, which changes together with the project's list. Its words weren't
  // loaded again, so it keeps their date: saving asks the database whether there are newer ones.
  function showEntry(savedEntry: ProjectLoreEntry) {
    onProjectChange((data) => withSavedEntry(data, savedEntry));
    onEntryChange((entry) =>
      entry.id === savedEntry.id ? { ...entry, ...savedEntry, updated_at: entry.updated_at } : entry,
    );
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

  // Into another folder, right beside another entry, or both
  function moveEntry(id: string, { parentId, place, isInIndex }: Destination) {
    return save(id, async () => {
      const news = [];

      if (entries.find((entry) => entry.id === id)?.folder_id !== parentId) {
        const saved = await loreService.moveLore(id, parentId);
        if (!saved) {
          return ENTRY_GONE;
        }

        showEntry(saved);
        onReveal(parentId);
        news.push(`Moved to ${getFolderLabel(folders, parentId) || "Unfiled"}.`);
      }

      if (place) {
        const shown = isInIndex ? entries : entries.filter((entry) => entry.folder_id === parentId);
        // Lore that was never arranged keeps the order it's seen in
        const all = isArranged(entries) ? sortEntries(entries, "manual") : entries;
        const ids = placeEntry(all.map((entry) => entry.id), shown.map((entry) => entry.id), id, place);

        await loreService.setLoreOrder(project.id, ids);
        onProjectChange((data) => withEntryOrder(data, ids));
        onOrderChange("manual");

        const besideEntry = entries.find((entry) => entry.id === place.besideId);
        const title = besideEntry && getEntryTitle(besideEntry, entries);
        news.push(`Now ${place.isAfter ? "after" : "before"} “${title}”.`);
        if (order !== "manual") {
          news.push("The lore is in manual order now.");
        }
      }

      arrive(id, news.join(" "));
    });
  }

  // It opens for writing, unless the writer has gone to another page in the meantime
  function openNewEntry(entry: ProjectLoreEntry, pageBefore: string) {
    onProjectChange((data) => withNewEntry(data, entry));
    onReveal(entry.folder_id);
    if (window.location.pathname === pageBefore) {
      navigate(`/lore/${entry.id}/edit`);
    }
  }

  // The entry exists from now on, private and without a name
  async function createEntry(folderId: string | null) {
    const page = window.location.pathname;
    const message = await save(NEW_ENTRY, async () => {
      const entry = await loreService.createLore({
        ...NEW_LORE,
        project_id: project.id,
        folder_id: folderId,
        author_id: project.owner_id,
      });
      openNewEntry(entry, page);
    });
    setProblem(message);
  }

  // Always private, whatever the first one is, and with its hidden fields still hidden
  async function duplicateEntry(id: string) {
    const page = window.location.pathname;
    const message = await save(id, async () => {
      const source = await loreService.getLoreById(id);
      if (!source) {
        return ENTRY_GONE;
      }

      const { author_id, project_id, folder_id, category, description, tags, image_url } = source;
      const { body } = withHiddenFields(source);
      const copy = await loreService.createLore({
        author_id,
        project_id,
        folder_id,
        title: getCopyTitle(source.title, entries.map((entry) => entry.title)),
        category,
        description,
        tags,
        image_url,
        is_public: false,
        body: isObject(body) ? { ...body, whole: true } : null,
      });
      openNewEntry(copy, page);
    });
    setProblem(message);
  }

  function handleEntryDeleted(id: string, title: string) {
    forgetEdits(getDraftKey(project.owner_id, "lore", id));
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

  // Into another folder, right beside one that stands there, or both
  function moveFolder(id: string, { parentId, place }: Destination) {
    return save(id, async () => {
      const news = [];

      if (folders.find((folder) => folder.id === id)?.parent_id !== parentId) {
        const saved = await folderService.moveFolder(id, parentId);
        if (!saved) {
          return FOLDER_GONE;
        }

        onProjectChange((data) => withSavedFolder(data, saved));
        if (parentId) {
          onReveal(parentId);
        }
        news.push(`Moved to ${getFolderLabel(folders, parentId) || "the top level"}.`);
      }

      if (place) {
        const ids = placeBeside(getFoldersInOrder(folders).map((folder) => folder.id), id, place);
        await folderService.setFolderOrder(project.id, ids);
        onProjectChange((data) => withFolderOrder(data, ids));
        const name = folders.find((folder) => folder.id === place.besideId)?.name;
        news.push(`Now ${place.isAfter ? "after" : "before"} “${name}”.`);
      }

      arrive(id, news.join(" "));
    });
  }

  // For a dragged row, and for Move up and Move down
  async function drop(item: DragItem, { error, ...destination }: Destination & Partial<Drop>) {
    const move = item.type === "folder" ? moveFolder : moveEntry;
    setProblem(error ?? (await move(item.id, destination)));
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
      onEntryChange((entry) => (entry.folder_id === folder.id ? { ...entry, folder_id: null, folder: null } : entry));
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
    createEntry,
    duplicateEntry,
    handleEntryDeleted,
    createFolder,
    renameFolder,
    moveFolder,
    drop,
    sortFoldersByName,
    deleteFolder,
  };
}

export type ProjectEditing = ReturnType<typeof useProjectEditing>;
