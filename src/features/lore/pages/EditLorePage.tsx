import { useRef } from "react";
import { useNavigate, useParams } from "react-router";
import OwnerGuard from "../../auth/guards/OwnerGuard.tsx";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import { useProjects } from "../../projects/hooks/useProjects.ts";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import LoreForm from "../components/LoreForm.tsx";
import { useLoreEntry } from "../hooks/useLoreEntry.ts";
import { loreService } from "../services/loreService.ts";
import { getLoreSaveErrorMessage, toLoreFormValues } from "../utils/loreValidation.ts";
import type { LorePayload } from "../utils/loreValidation.ts";

export default function EditLorePage() {
  const { entryId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { entry, isLoading, error, refetch } = useLoreEntry(entryId);
  const {
    projects,
    isLoading: isLoadingProjects,
    error: projectsError,
    refetch: refetchProjects,
  } = useProjects(user?.id);
  const headingRef = useRef<HTMLHeadingElement>(null);

  async function handleSave(id: string, payload: LorePayload) {
    try {
      const updated = await loreService.updateLore(id, payload);

      // No row was updated: the entry was deleted meanwhile (e.g. in another tab)
      if (!updated) {
        return "This entry no longer exists. It may have been deleted.";
      }

      navigate(`/lore/${id}`);
    } catch (saveError) {
      return getLoreSaveErrorMessage(saveError);
    }
  }

  // Offline, both requests fail, so one press reloads everything that did. Try again disappears
  // when pressed, so focus moves to the heading, which stays.
  function handleRetry() {
    if (error) {
      refetch();
    }
    if (projectsError) {
      refetchProjects();
    }
    headingRef.current?.focus();
  }

  if (!isLoading && !error && !entry) {
    return (
      <section className="page">
        <NotFoundState title="Lore not found" text="This entry doesn't exist, or it's private." />
      </section>
    );
  }

  let content;

  if (isLoading) {
    content = <Loader label="Loading the lore entry…" />;
  } else if (error) {
    content = <ErrorMessage message={getErrorMessage(error)} onRetry={handleRetry} />;
  } else if (entry) {
    let formContent;

    if (isLoadingProjects) {
      formContent = <Loader label="Loading your projects…" />;
    } else if (projectsError) {
      formContent = <ErrorMessage message={getErrorMessage(projectsError)} onRetry={handleRetry} />;
    } else {
      formContent = (
        <>
          <p className="mb-8 text-parchment-300 wrap-anywhere">
            Editing{" "}
            <span className="font-semibold text-parchment-100">
              <WriterText text={entry.title} />
            </span>
          </p>
          <LoreForm
            key={entry.id}
            initialValues={toLoreFormValues(entry)}
            projects={projects}
            currentFolder={entry.folder}
            submitLabel="Save changes"
            pendingLabel="Saving…"
            cancelTo={`/lore/${entry.id}`}
            onSubmit={(payload) => handleSave(entry.id, payload)}
          />
        </>
      );
    }

    content = (
      <OwnerGuard ownerId={entry.author_id} redirectTo={`/lore/${entry.id}`}>
        {formContent}
      </OwnerGuard>
    );
  }

  return (
    <section className="page">
      <PageTitle title="Edit Lore" />
      <div className="mx-auto max-w-2xl">
        <h1 ref={headingRef} tabIndex={-1} className="page-title">
          Edit Lore
        </h1>
        <div className="mt-2">{content}</div>
      </div>
    </section>
  );
}
