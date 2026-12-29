import { useOutletContext } from "react-router";
import { changeAppreciationCount } from "../../appreciation/utils/appreciationCount.ts";
import type { AppreciationChange } from "../../appreciation/utils/appreciationCount.ts";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import type { WorkspaceContext } from "../../projects/components/ProjectWorkspaceLayout.tsx";
import { getFolderLabel } from "../../projects/utils/projectContents.ts";
import Breadcrumbs from "../../../shared/components/Breadcrumbs.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import LoreArticle from "../components/LoreArticle.tsx";
import { getEntryTitle } from "../utils/entryTitle.ts";

// ProjectWorkspaceLayout loads the entry and its project and passes them as outlet context.
export default function LoreDetailsPage() {
  const { user } = useAuth();
  const { entryState, projectState, retryFocus } = useOutletContext<WorkspaceContext>();
  const { entry, linkedLore, linksError, isLoading, error, updateData: updateEntry } = entryState;
  const { project, folders, isLoading: isProjectLoading, error: projectError } = projectState;
  const { headingRef, retry } = retryFocus;

  // change is 1 (added) or -1 (removed)
  function handleAppreciationChange(change: AppreciationChange) {
    updateEntry((current) => changeAppreciationCount(current, change));
  }

  if (isLoading) {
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
  const isOwner = user?.id === entry.author_id;

  return (
    <>
      <PageTitle title={getEntryTitle(entry.title)} />
      {Boolean(projectError) && (
        <div className="mb-6 grid gap-4">
          {/* The workspace, which has them otherwise, is missing too */}
          <Breadcrumbs
            crumbs={[
              isOwner
                ? { label: "Projects", to: "/projects" }
                : { label: entry.author?.display_name ?? "Unknown creator", to: `/profile/${entry.author_id}` },
              { label: entry.project.title, to: `/projects/${entry.project_id}` },
              { label: getEntryTitle(entry.title) },
            ]}
          />
          <ErrorMessage
            message={`The project's contents couldn't be loaded. ${getErrorMessage(projectError)}`}
            onRetry={retry}
          />
        </div>
      )}
      {Boolean(linksError) && (
        <div className="mb-6">
          <ErrorMessage
            message={`The links to other entries couldn't be loaded. ${getErrorMessage(linksError)}`}
            onRetry={retry}
          />
        </div>
      )}
      <LoreArticle
        // Another entry starts with its own picture, and not in Reader view
        key={entry.id}
        headingRef={headingRef}
        entry={entry}
        linkedLore={linkedLore}
        folderLabel={folderLabel}
        isOwner={isOwner}
        onAppreciationChange={handleAppreciationChange}
      />
    </>
  );
}
