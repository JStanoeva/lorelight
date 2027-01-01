import { useEffect, useRef, useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { changeAppreciationCount } from "../../appreciation/utils/appreciationCount.ts";
import type { AppreciationChange } from "../../appreciation/utils/appreciationCount.ts";
import AuthGuard from "../../auth/guards/AuthGuard.tsx";
import OwnerGuard from "../../auth/guards/OwnerGuard.tsx";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import type { WorkspaceContext } from "../../projects/components/ProjectWorkspaceLayout.tsx";
import { getFolderLabel, withSavedEntry } from "../../projects/utils/projectContents.ts";
import Breadcrumbs from "../../../shared/components/Breadcrumbs.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { useHasDraft } from "../../../shared/hooks/useHasDraft.ts";
import { getDraftKey, writeDraft } from "../../../shared/utils/editDraft.ts";
import { readCancelled, readSession, removeCancelled } from "../../../shared/utils/editSession.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import LoreArticle from "../components/LoreArticle.tsx";
import { useLoreEditor } from "../hooks/useLoreEditor.ts";
import type { LinkedLore, LoreDetails, ProjectLoreEntry } from "../services/loreService.ts";
import { getEntryTitle } from "../utils/entryTitle.ts";

// ProjectWorkspaceLayout loads the entry and its project and passes them as outlet context. The
// entry is read and written on the same page.
export default function LoreDetailsPage({ isEditing: isEditAddress = false }: { isEditing?: boolean }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { entryState, projectState, retryFocus, projectSlot } = useOutletContext<WorkspaceContext>();
  const { entry, linkedLore, linksError, areWordsMissing, isRefreshing, error, updateData: updateEntry } = entryState;
  const { project, folders, entries, isLoading: isProjectLoading, error: projectError } = projectState;
  const { headingRef, retry } = retryFocus;
  const editLinkRef = useRef<HTMLAnchorElement>(null);
  const isOwner = user !== null && user?.id === entry?.author_id;
  // Loaded while the owner still reads, so it's there when they want to write
  const { LoreEditor, hasFailed: hasEditorFailed, retry: retryEditor } = useLoreEditor(isOwner);
  const draftKey = isOwner && entry ? getDraftKey(user.id, "lore", entry.id) : null;
  // Entries stay in editing until Done or Cancel, also while others are open
  const isInEditing = draftKey !== null && readSession(draftKey) !== null;
  const isEditing = isEditAddress || isInEditing;
  const wasEditing = useRef(isEditing);
  // The entry can be read until its editor has arrived. Editing begins with the newest version, and
  // goes on at once with a remembered one.
  const isReady = !isRefreshing || (isInEditing && !areWordsMissing);
  const OpenEditor = isEditing && isReady ? LoreEditor : null;
  const isUnsaved = useHasDraft(OpenEditor ? null : draftKey);
  const cancelled = draftKey && !isEditing ? readCancelled(draftKey) : null;
  // Goes up when the editor has to begin anew
  const [editorCount, setEditorCount] = useState(0);

  const editPath = `/lore/${entry?.id}/edit`;
  const isAddressMissing = isInEditing && !isEditAddress;
  useEffect(() => {
    if (isAddressMissing) {
      navigate(editPath, { replace: true });
    }
  }, [isAddressMissing, editPath, navigate]);

  // The button that ended the editing is gone, so the focus returns to the one that started it
  useEffect(() => {
    if (wasEditing.current && !isEditing && document.activeElement === document.body) {
      editLinkRef.current?.focus({ preventScroll: true });
    }
    wasEditing.current = isEditing;
  }, [isEditing]);

  // change is 1 (added) or -1 (removed)
  function handleAppreciationChange(change: AppreciationChange) {
    updateEntry((current) => changeAppreciationCount(current, change));
  }

  function handleSaved(saved: LoreDetails, row: ProjectLoreEntry | null, links: LinkedLore[]) {
    if (row) projectState.updateData((data) => withSavedEntry(data, row));
    entryState.remember(saved, links);
  }

  // As words that aren't saved yet, which the editor saves at once
  function handleBringBack() {
    if (draftKey && cancelled) {
      writeDraft(draftKey, cancelled);
      removeCancelled(draftKey);
      navigate(editPath, { replace: true });
    }
  }

  // Before anything else: a guest may see "not found" here only because they aren't logged in
  if (isEditing && !user) {
    return <AuthGuard />;
  }

  if (!entry && isRefreshing) {
    return <Loader label="Loading the lore entry…" />;
  }

  // No title without an entry, so the h1 is visually hidden; focus lands on it after Try again
  if (error) {
    return (
      <>
        <PageTitle title="Lore entry" />
        <h1 ref={headingRef} tabIndex={-1} className="sr-only">
          Lore entry
        </h1>
        <ErrorMessage message={getErrorMessage(error)} onRetry={retry} />
      </>
    );
  }

  if (!entry) {
    return (
      <div ref={headingRef} tabIndex={-1}>
        <NotFoundState title="Lore not found" text="This entry doesn't exist, or it's private." />
      </div>
    );
  }

  if (isProjectLoading) {
    return <Loader label="Loading the lore entry…" />;
  }

  // From the sidebar's list, so a rename or delete there shows here at once. Without the sidebar
  // (its project failed to load), the copy loaded with the entry is used.
  const folderLabel = project ? getFolderLabel(folders, entry.folder_id) : (entry.folder?.name ?? "");
  // Loading again would take the editor away, with all the words that aren't saved yet
  const retryLoading = isEditing ? undefined : retry;
  const canStillWrite = isEditing ? "You can still write, and it's saved." : "";
  const title = getEntryTitle(entry);
  const article = (
    <LoreArticle
      // Another entry starts with its own picture, and not in Reader view
      key={entry.id}
      headingRef={headingRef}
      editLinkRef={editLinkRef}
      entry={entry}
      linkedLore={linkedLore}
      folderLabel={folderLabel}
      isOwner={isOwner}
      isUnsaved={isUnsaved}
      onBringBack={cancelled ? handleBringBack : undefined}
      isEditing={isEditing}
      areWordsMissing={areWordsMissing}
      isRefreshing={isRefreshing}
      onAppreciationChange={handleAppreciationChange}
    />
  );

  return (
    <>
      <PageTitle title={isEditing ? `Editing ${title}` : title} />
      {Boolean(projectError) && (
        <div className="mb-6 grid gap-4">
          {/* The workspace, which has them otherwise, is missing too */}
          <Breadcrumbs
            crumbs={[
              isOwner
                ? { label: "Projects", to: "/projects" }
                : { label: entry.author?.display_name ?? "Unknown creator", to: `/profile/${entry.author_id}` },
              { label: entry.project.title, to: `/projects/${entry.project_id}` },
              { label: title },
            ]}
          />
          <ErrorMessage
            message={`The project's contents couldn't be loaded. ${canStillWrite || getErrorMessage(projectError)}`}
            onRetry={retryLoading}
          />
        </div>
      )}
      {Boolean(linksError) && (
        <div className="mb-6">
          <ErrorMessage
            message={`The links to other entries couldn't be loaded. ${canStillWrite || getErrorMessage(linksError)}`}
            onRetry={retryLoading}
          />
        </div>
      )}
      {isEditing && hasEditorFailed && (
        <div className="mb-6">
          <ErrorMessage message="The editor couldn't be loaded. Check your connection." onRetry={retryEditor} />
        </div>
      )}
      {isEditing ? (
        <OwnerGuard ownerId={entry.author_id} redirectTo={`/lore/${entry.id}`}>
          {OpenEditor ? (
            <OpenEditor
              key={`${entry.id} ${editorCount}`}
              entry={entry}
              linkedLore={linkedLore}
              projectFolders={project ? folders : null}
              projectEntries={entries}
              projectSlot={projectSlot ?? null}
              loadProject={projectState.preload}
              onSaved={handleSaved}
              onOutdated={() => setEditorCount((count) => count + 1)}
              onClosed={entryState.refresh}
            />
          ) : (
            article
          )}
        </OwnerGuard>
      ) : (
        article
      )}
    </>
  );
}
