import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, SubmitEvent } from "react";
import { useNavigate } from "react-router";
import VisibilityFlag from "../../lore/components/VisibilityFlag.tsx";
import EditButtons from "../../../shared/components/EditButtons.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import InlineChoice from "../../../shared/components/InlineChoice.tsx";
import InlineText from "../../../shared/components/InlineText.tsx";
import { useEditDraft } from "../../../shared/hooks/useEditDraft.ts";
import { useForm } from "../../../shared/hooks/useForm.ts";
import { useImageCheck } from "../../../shared/hooks/useImageCheck.ts";
import { useSaveShortcut } from "../../../shared/hooks/useSaveShortcut.ts";
import { getDraftKey, readDraft } from "../../../shared/utils/editDraft.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { isComposing } from "../../../shared/utils/isComposing.ts";
import { PROJECT_GENRES } from "../constants/genres.ts";
import { PROJECT_FORMATS } from "../constants/projectFormats.ts";
import { projectService } from "../services/projectService.ts";
import type { ProjectDetails, SavedProject } from "../services/projectService.ts";
import { openProject } from "../utils/projectDraft.ts";
import type { ProjectDraft } from "../utils/projectDraft.ts";
import { getFormatLabel, getGenreLabel } from "../utils/projectLabels.ts";
import {
  getProjectChanges,
  NEW_PROJECT_VALUES,
  PROJECT_DESCRIPTION_MAX,
  PROJECT_TITLE_MAX,
  toProjectPayload,
  validateProject,
} from "../utils/projectValidation.ts";
import CoverDialog from "./CoverDialog.tsx";
import ProjectBanner from "./ProjectBanner.tsx";

const GENRE_OPTIONS = [{ value: "", label: "No genre" }, ...PROJECT_GENRES];
const VISIBILITY_OPTIONS = [
  { value: "private", label: "Private" },
  { value: "public", label: "Public" },
];

interface ProjectEditorProps {
  project: ProjectDetails;
  onSaved: (project: SavedProject) => void;
}

// The top of the project page while its owner writes: the same picture and words, now editable
export default function ProjectEditor({ project, onSaved }: ProjectEditorProps) {
  const navigate = useNavigate();
  const draftKey = getDraftKey(project.owner_id, "projects", project.id);
  const [opening] = useState(() => openProject(project, readDraft(draftKey)?.content));
  const { values, getShownError, handleChange, handleBlur, setValue, validateBeforeSubmit } = useForm(
    opening.values,
    validateProject,
  );
  const [isCoverOpen, setIsCoverOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  useSaveShortcut(formRef);
  const coverStatus = useImageCheck(values.cover_url || null);

  // Renamed in the sidebar meanwhile: the title here follows
  const [savedTitle, setSavedTitle] = useState(project.title);
  if (project.title !== savedTitle) {
    setSavedTitle(project.title);
    setValue("title", project.title);
  }

  const draft: ProjectDraft = useMemo(
    () => ({ before: { ...opening.before, title: savedTitle }, values }),
    [opening, savedTitle, values],
  );
  const { isKept, closeDraft } = useEditDraft({
    key: draftKey,
    content: draft,
    getDraft: () => {
      // Public is chosen anew
      const changes = Object.entries(getProjectChanges(values, project));
      const hasChanges = changes.some(([name, value]) => name !== "is_public" || !value);
      return hasChanges ? { title: values.title.trim() || project.title, content: draft } : null;
    },
    isOutdated: !opening.isDraft,
  });

  // Typing replaces the name every new project starts with, and continues any other
  useEffect(() => {
    const field = titleRef.current;
    if (!field) {
      return;
    }

    field.focus({ preventScroll: true });
    const isNew = field.value === NEW_PROJECT_VALUES.title;
    field.setSelectionRange(isNew ? 0 : field.value.length, field.value.length);
  }, []);

  // Enter ends the title
  function handleTitleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !isComposing(event)) {
      event.preventDefault();
      const description = event.currentTarget.form?.elements.namedItem("description");
      if (description instanceof HTMLElement) {
        description.focus();
      }
    }
  }

  // `replace`, so Back doesn't open the editor again
  function showProject() {
    navigate(`/projects/${project.id}`, { replace: true });
  }

  function closeEditor() {
    closeDraft();
    showProject();
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // Saved now: after the await, event.currentTarget is already null
    const form = event.currentTarget;

    if (isPending) {
      return;
    }

    // Under a long description, its message could be below the window
    if (!validateBeforeSubmit(form)) {
      form.querySelector(".field-error")?.scrollIntoView({ block: "nearest" });
      return;
    }

    const changes = getProjectChanges(values, project);
    if (Object.keys(changes).length === 0) {
      closeEditor();
      return;
    }

    setIsPending(true);
    setServerError("");

    try {
      const saved = await projectService.updateProject(project.id, changes);
      if (!saved) {
        setServerError("This project no longer exists. It may have been deleted.");
        setIsPending(false);
        return;
      }

      closeDraft();
      onSaved(saved);
      // The writer may have followed a link while it was saving
      if (form.isConnected) {
        showProject();
      }
    } catch (error) {
      setServerError(getErrorMessage(error));
      setIsPending(false);
    }
  }

  const coverError = getShownError("cover_url");
  let note = "";
  if (!isKept) {
    note = "This browser has no room to keep unsaved words. Please save before you leave.";
  } else if (opening.hasNewer) {
    note = "Your unsaved changes are back. This project was also changed somewhere else, and Save puts yours in its place.";
  } else if (coverStatus === "failed") {
    note = "This link doesn't open a picture, so the drawing is shown instead.";
  } else if (values.is_public && !project.is_public) {
    note = "Save to share this project and its public entries.";
  } else if (!values.is_public && project.is_public) {
    note = "Once you save, only you can see this project and its entries, public ones too.";
  } else if (opening.isDraft) {
    note = "Your unsaved changes are back.";
  }

  return (
    <>
      <form ref={formRef} noValidate onSubmit={handleSubmit}>
        <ProjectBanner project={toProjectPayload(values)}>
          <button type="button" className="ws-change-cover" aria-haspopup="dialog" onClick={() => setIsCoverOpen(true)}>
            <Icon name="photo" />
            Change cover
          </button>
        </ProjectBanner>

        <div className="ws-meta">
          <div className="ws-choices">
            <InlineChoice
              label="Format"
              name="format"
              value={values.format}
              options={PROJECT_FORMATS}
              onChange={handleChange}
            >
              {getFormatLabel(values.format)}
            </InlineChoice>
            <InlineChoice
              label="Genre"
              name="genre"
              value={values.genre}
              options={GENRE_OPTIONS}
              onChange={handleChange}
            >
              {getGenreLabel(values.genre) || "Add genre"}
            </InlineChoice>
            <InlineChoice
              label="Visibility"
              value={values.is_public ? "public" : "private"}
              options={VISIBILITY_OPTIONS}
              onChange={(event) => setValue("is_public", event.target.value === "public")}
            >
              <VisibilityFlag visibility={values.is_public ? "public" : "private"} />
            </InlineChoice>
          </div>
          <EditButtons isPending={isPending} onCancel={closeEditor} />
        </div>

        {/* Always rendered, so screen readers notice when its text changes */}
        <p role="status" className="ws-edit-note">
          {note}
        </p>
        {coverError && <p className="field-error mb-4">{coverError}</p>}
        {serverError && (
          <div className="mb-4">
            <ErrorMessage message={serverError} />
          </div>
        )}

        <InlineText
          as="h1"
          className="ws-title"
          ref={titleRef}
          label="Title"
          name="title"
          value={values.title}
          limit={PROJECT_TITLE_MAX}
          isOneLine
          placeholder="Title"
          readOnly={isPending}
          autoComplete="off"
          spellCheck={false}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleTitleKeyDown}
          error={getShownError("title")}
        />
        <InlineText
          className="ws-description"
          label="Description"
          name="description"
          value={values.description}
          limit={PROJECT_DESCRIPTION_MAX}
          placeholder="What kind of world is this?"
          readOnly={isPending}
          onChange={handleChange}
          onBlur={handleBlur}
          error={getShownError("description")}
        />
      </form>

      {/* Outside the form, because it has a form of its own */}
      {isCoverOpen && (
        <CoverDialog
          cover={values}
          genre={values.genre}
          onChoose={({ cover_art, cover_url }) => {
            setValue("cover_art", cover_art);
            setValue("cover_url", cover_url);
          }}
          onClose={() => setIsCoverOpen(false)}
        />
      )}
    </>
  );
}
