import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FocusEvent, KeyboardEvent, SubmitEvent } from "react";
import { flushSync } from "react-dom";
import { useLocation, useNavigate } from "react-router";
import { constellationService } from "../../constellation/services/constellationService.ts";
import VisibilityFlag from "../../lore/components/VisibilityFlag.tsx";
import ChoiceNeeded from "../../../shared/components/ChoiceNeeded.tsx";
import DoneButtons from "../../../shared/components/DoneButtons.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import InlineChoice from "../../../shared/components/InlineChoice.tsx";
import InlineText from "../../../shared/components/InlineText.tsx";
import RevealDialog from "../../../shared/components/RevealDialog.tsx";
import StepButtons from "../../../shared/components/StepButtons.tsx";
import { useFormErrors } from "../../../shared/hooks/useFormErrors.ts";
import { useImageCheck } from "../../../shared/hooks/useImageCheck.ts";
import { useSaveShortcut } from "../../../shared/hooks/useSaveShortcut.ts";
import { useValueHistory } from "../../../shared/hooks/useValueHistory.ts";
import { isBlank } from "../../../shared/utils/cleanText.ts";
import { getDraftKey, readDraft } from "../../../shared/utils/editDraft.ts";
import { readSession } from "../../../shared/utils/editSession.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { isComposing } from "../../../shared/utils/isComposing.ts";
import { PROJECT_GENRES } from "../constants/genres.ts";
import { PROJECT_FORMATS } from "../constants/projectFormats.ts";
import { useProjectSaving } from "../hooks/useProjectSaving.ts";
import type { ProjectDetails, SavedProject } from "../services/projectService.ts";
import { openProject } from "../utils/projectDraft.ts";
import { getFormatLabel, getGenreLabel } from "../utils/projectLabels.ts";
import {
  NEW_PROJECT_VALUES,
  PROJECT_DESCRIPTION_MAX,
  PROJECT_TITLE_MAX,
  toProjectPayload,
  validateProject,
} from "../utils/projectValidation.ts";
import CoverDialog from "./CoverDialog.tsx";
import HideProjectDialog from "./HideProjectDialog.tsx";
import ProjectBanner from "./ProjectBanner.tsx";

const GENRE_OPTIONS = [{ value: "", label: "No genre" }, ...PROJECT_GENRES];
const VISIBILITY_OPTIONS = [
  { value: "private", label: "Private" },
  { value: "public", label: "Public" },
];

interface ProjectEditorProps {
  project: ProjectDetails;
  // Also called after this page was left, once its last words have arrived
  onSaved: (project: SavedProject) => void;
}

// The top of the project page while its owner writes: the same picture and words, now editable
export default function ProjectEditor({ project, onSaved }: ProjectEditorProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const draftKey = getDraftKey(project.owner_id, "projects", project.id);
  const [opening] = useState(() =>
    openProject(project, { draft: readDraft(draftKey)?.content, session: readSession(draftKey) }),
  );
  // The last words are on their way, and then the page closes
  const [isPending, setIsPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { values, announcement, steps, ...editing } = useValueHistory({
    start: opening.values,
    formRef,
    isLocked: isPending,
  });
  const { getShownError, handleBlur, validateBeforeSubmit } = useFormErrors(values, validateProject);
  const saving = useProjectSaving({
    draftKey,
    opening,
    project,
    values,
    onFollow: editing.follow,
    onForgetSteps: () => editing.restart(),
    onSaved,
  });
  const { problem, question, setProblem } = saving;
  const { is_public: isPublic } = saving.project;
  const [isCoverOpen, setIsCoverOpen] = useState(false);
  // Who reads the project is being saved
  const [isChoosing, setIsChoosing] = useState(false);
  // Private would take its lore away from people who have saved it
  const [isHiding, setIsHiding] = useState(false);
  // Cancel would show others older words that only the writer has read
  const [isRevealing, setIsRevealing] = useState(false);
  // Public is chosen, and Publish does it
  const [wantsPublic, setWantsPublic] = useState(false);
  const isPublishing = wantsPublic && !isPublic;
  const titleRef = useRef<HTMLTextAreaElement>(null);
  useSaveShortcut(formRef);
  const coverStatus = useImageCheck(values.cover_url || null);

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

  function handleChange(event: ChangeEvent<HTMLTextAreaElement | HTMLSelectElement>) {
    saving.prepareToWrite();
    editing.handleChange(event);
  }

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

  // A title that was taken away comes back, and Undo never brings an empty one
  function restoreTitle() {
    editing.restore("title", saving.project.title);
  }

  function handleTitleBlur(event: FocusEvent<HTMLTextAreaElement>) {
    handleBlur(event);
    restoreTitle();
  }

  // Everything else saves itself, and this waits until all of it has arrived. `replace`, so Back
  // doesn't open the editor again.
  async function finish(close: () => Promise<boolean>) {
    setIsPending(true);
    const isDone = await close();
    setIsPending(false);
    if (!isDone || !saving.close()) {
      return;
    }

    // The writer may have followed a link while it was saving
    if (window.location.pathname === pathname) {
      navigate(`/projects/${project.id}`, { replace: true });
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const { submitter } = event.nativeEvent;
    if (isPending || isChoosing) {
      return;
    }

    // With Ctrl+S the title can still have the focus. The form goes on once it has the old one again.
    if (isBlank(values.title) && !isBlank(saving.project.title)) {
      restoreTitle();
      setTimeout(() => form.requestSubmit(submitter));
      return;
    }
    // Under a long description, its message could be below the window
    if (!validateBeforeSubmit(form)) {
      form.querySelector(".field-error")?.scrollIntoView({ block: "nearest" });
      return;
    }

    // Ctrl+S never publishes: only the button does
    const isPublishPressed = isPublishing && submitter !== null;
    void finish(isPublishPressed ? () => saving.choose(true) : saving.finish);
  }

  function handleCancelPress() {
    if (saving.wouldReveal()) {
      setIsRevealing(true);
    } else {
      handleCancel();
    }
  }

  function handleCancel() {
    setIsRevealing(false);
    setWantsPublic(false);
    void finish(() => saving.cancel(() => flushSync(() => editing.restart(saving.start))));
  }

  async function makePrivate() {
    setIsHiding(false);
    setIsChoosing(true);
    await saving.choose(false);
    setIsChoosing(false);
  }

  // When others can no longer read its lore, the database takes it out of their Constellations
  async function handleVisibilityChoice(value: string) {
    setWantsPublic(value === "public");
    // Publish can have arrived without an answer
    if (value === "public" || (!isPublic && !saving.isUnsure())) {
      return;
    }

    setIsChoosing(true);
    try {
      if (await constellationService.isProjectSavedByOthers(project.id, project.owner_id)) {
        setIsHiding(true);
      } else {
        await makePrivate();
      }
    } catch (error) {
      setProblem(getErrorMessage(error));
    }
    setIsChoosing(false);
  }

  // The message goes away with its button, so the focus moves to Done
  function handleKeepMine() {
    formRef.current?.querySelector<HTMLElement>("[type='submit']")?.focus({ preventScroll: true });
    saving.keepMine();
  }

  const coverError = getShownError("cover_url");
  let note = "";
  if (!saving.isKept) {
    note = "This browser has no room to keep unsaved words. Please stay on this page until they're saved.";
  } else if (coverStatus === "failed") {
    note = "This link doesn't open a picture, so the drawing is shown instead.";
  } else if (isPublishing) {
    note = "Only you can see this project until you press Publish. Its public entries are shared with it.";
  } else if (opening.isRecovered) {
    note = "Your unsaved changes are back.";
  }

  return (
    <>
      <form ref={formRef} noValidate onSubmit={handleSubmit}>
        <ProjectBanner project={toProjectPayload(values)}>
          <button
            type="button"
            className="ws-change-cover"
            data-line="cover_art cover_url"
            aria-haspopup="dialog"
            disabled={isPending}
            onClick={() => setIsCoverOpen(true)}
          >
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
              disabled={isPending}
              onChange={handleChange}
            >
              {getFormatLabel(values.format)}
            </InlineChoice>
            <InlineChoice
              label="Genre"
              name="genre"
              value={values.genre}
              options={GENRE_OPTIONS}
              disabled={isPending}
              onChange={handleChange}
            >
              {getGenreLabel(values.genre) || "Add genre"}
            </InlineChoice>
            <InlineChoice
              label="Visibility"
              value={isPublic || isPublishing ? "public" : "private"}
              options={VISIBILITY_OPTIONS}
              disabled={isPending}
              isWaiting={isChoosing}
              onChange={(event) => void handleVisibilityChoice(event.target.value)}
            >
              <VisibilityFlag visibility={isPublic || isPublishing ? "public" : "private"} />
            </InlineChoice>
          </div>
          <div className="ws-edit-tools">
            <StepButtons {...steps} />
            <DoneButtons
              status={isChoosing ? "waiting" : saving.status}
              isKept={saving.isKept}
              isWaiting={isPending || isChoosing}
              isPublishing={isPublishing}
              onCancel={handleCancelPress}
            />
          </div>
        </div>

        {/* Always rendered, so screen readers notice when its text changes */}
        <p role="status" className="ws-edit-note">
          {note}
        </p>
        <p role="status" className="sr-only">
          <span key={announcement.count}>{announcement.text}</span>
        </p>
        {coverError && <p className="field-error mb-4">{coverError}</p>}
        {problem && (
          <div className="mb-4">
            <ErrorMessage message={problem} />
          </div>
        )}
        {question && (
          <div className="mb-4">
            <ChoiceNeeded
              noun="project"
              path={`/projects/${project.id}`}
              isNewlyPublic={question === "public"}
              onKeepMine={handleKeepMine}
            />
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
          onBlur={handleTitleBlur}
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
          onChoose={(cover) => {
            saving.prepareToWrite();
            editing.write(cover);
          }}
          onClose={() => setIsCoverOpen(false)}
        />
      )}
      {isHiding && <HideProjectDialog onConfirm={() => void makePrivate()} onCancel={() => setIsHiding(false)} />}
      {isRevealing && (
        <RevealDialog noun="project" onConfirm={handleCancel} onCancel={() => setIsRevealing(false)} />
      )}
    </>
  );
}
