import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.tsx";
import FormField from "../../../shared/components/FormField.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { useProjects } from "../hooks/useProjects.ts";
import { projectService } from "../services/projectService.ts";
import type { ProjectDetails } from "../services/projectService.ts";

function formatEntryCount(count: number) {
  return count === 1 ? "1 lore entry" : `${count} lore entries`;
}

interface DeleteProjectDialogProps {
  project: Pick<ProjectDetails, "id" | "owner_id" | "title">;
  entryCount: number;
  onCancel: () => void;
  onDeleted: (isLoreDeleted: boolean) => void;
}

// Mounted only while open (hence isOpen), and only for the owner
export default function DeleteProjectDialog({ project, entryCount, onCancel, onDeleted }: DeleteProjectDialogProps) {
  const { projects, isLoading: isLoadingProjects, error: projectsError } = useProjects(project.owner_id);
  const [choice, setChoice] = useState<"delete" | "move">("delete");
  const [targetId, setTargetId] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");
  // Delete was pressed with no move target; the select's error is derived from it
  const [hasMissedTarget, setHasMissedTarget] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);

  const otherProjects = projects.filter((item) => item.id !== project.id);
  const canMove = entryCount > 0 && otherProjects.length > 0;
  const isMoving = canMove && choice === "move";
  // Delete waits while the other projects load, so it can't run before "Move" is offered
  const isCheckingProjects = entryCount > 0 && isLoadingProjects;

  async function handleConfirm() {
    // flushSync renders the error before focus moves, so the screen reader reads both together
    if (isMoving && !targetId) {
      flushSync(() => setHasMissedTarget(true));
      selectRef.current?.focus();
      return;
    }

    setIsPending(true);
    setError("");

    try {
      const deleted = isMoving
        ? await projectService.moveLoreAndDeleteProject(project.id, targetId)
        : await projectService.deleteProject(project.id);

      if (!deleted) {
        setError("This project no longer exists. It may have been deleted already.");
        setIsPending(false);
        return;
      }

      onDeleted(!isMoving);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setIsPending(false);
    }
  }

  return (
    <ConfirmDialog
      isOpen
      title={<>Delete "<WriterText text={project.title} />"?</>}
      error={error}
      confirmLabel="Delete project"
      pendingLabel={isMoving ? "Moving lore…" : "Deleting…"}
      isPending={isPending}
      isConfirmDisabled={isCheckingProjects}
      onConfirm={handleConfirm}
      onCancel={onCancel}
    >
      {entryCount === 0 ? (
        <p>This project has no lore yet. Deleting it can't be undone.</p>
      ) : (
        <fieldset className="flex flex-col gap-3" disabled={isPending}>
          <legend className="mb-1">
            This project has {formatEntryCount(entryCount)}. What should happen to the lore?
          </legend>

          <label className="flex items-start gap-3">
            <input
              type="radio"
              name="delete-choice"
              value="delete"
              checked={!isMoving}
              onChange={() => setChoice("delete")}
              className="mt-1 accent-gold-400"
            />
            <span>Delete it with the project. Its appreciations and Constellation saves go too.</span>
          </label>

          {canMove && (
            <label className="flex items-start gap-3">
              <input
                type="radio"
                name="delete-choice"
                value="move"
                checked={isMoving}
                onChange={() => setChoice("move")}
                className="mt-1 accent-gold-400"
              />
              <span>Move it to another of my projects first, then delete this one.</span>
            </label>
          )}

          {isMoving && (
            // FormField passes the ref on to the <select> (in React 19, ref is a normal prop)
            <FormField
              as="select"
              ref={selectRef}
              label="Move the lore to"
              value={targetId}
              onChange={(event) => setTargetId(event.target.value)}
              hint="Moved entries arrive outside any folder."
              error={hasMissedTarget && !targetId ? "Choose the project that should receive the lore." : undefined}
            >
              <option value="">Choose a project</option>
              {otherProjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </FormField>
          )}

          {isCheckingProjects && (
            <p className="field-hint" role="status">
              Checking your other projects…
            </p>
          )}

          {!canMove && !isLoadingProjects && (
            <p className="field-hint">
              {projectsError
                ? "Your other projects couldn't be loaded, so moving the lore isn't available right now."
                : "To keep this lore, create another project first and move the lore there."}
            </p>
          )}
        </fieldset>
      )}
    </ConfirmDialog>
  );
}
