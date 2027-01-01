import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { isNewer } from "../../lore/utils/shownEntry.ts";
import { useEditDraft } from "../../../shared/hooks/useEditDraft.ts";
import { createAutosaver, waitForSave } from "../../../shared/utils/autosaver.ts";
import type { Autosaver, SaveResult, SaveStatus } from "../../../shared/utils/autosaver.ts";
import { getDraftKey } from "../../../shared/utils/editDraft.ts";
import type { NewDraft } from "../../../shared/utils/editDraft.ts";
import {
  endSession,
  keepCancelled,
  readCancelled,
  removeCancelled,
  writeSession,
} from "../../../shared/utils/editSession.ts";
import { forgetEdits } from "../../../shared/utils/forgetEdits.ts";
import { getErrorMessage, isRefused } from "../../../shared/utils/getErrorMessage.ts";
import { projectService } from "../services/projectService.ts";
import type { ProjectDetails, SavedProject } from "../services/projectService.ts";
import { followInStep, followProject, getProjectQuestion, hasWordsToSave } from "../utils/projectDraft.ts";
import type { ProjectDraft, ProjectOpening, ProjectSession, ProjectWork } from "../utils/projectDraft.ts";
import { getSaveableChanges, toProjectFormValues, toProjectPayload, validateProject } from "../utils/projectValidation.ts";
import type { ProjectValues } from "../utils/projectValidation.ts";
import { sendProject } from "../utils/sendProject.ts";

// On a bad connection there can be many requests without an answer
const SENT_MAX = 100;
const LORE_WAIT_MS = 5000;

// What moves along with every save
interface SavedWork extends Omit<ProjectWork, "values"> {
  // The newest version that's known here
  project: ProjectDetails;
  // The writer knows that others can read it
  hasReaders: boolean;
  // Others could read it when Edit was pressed, and ever since
  hadReaders: boolean;
}

// Who can read the project, which is saved at once
interface Choice {
  isPublic: boolean;
  isSaved: boolean;
  error?: unknown;
}

// The page as it is right now. It's saved from here, also after its writer has gone somewhere else.
interface LivePage extends SavedWork {
  values: ProjectValues;
  // As the autosave last heard of them
  noticed: ProjectValues;
  // The changes that Cancel took away. They can come back until something else is written.
  cancelled: NewDraft | null;
  choice: Choice | null;
  // A request has failed, so nobody knows whether it arrived
  isUnsure: boolean;
  // Deleted somewhere else
  isGone: boolean;
  // Its writer has gone to another page. It can still be saving.
  isLeft: boolean;
  isClosed: boolean;
}

interface ProjectSavingOptions {
  draftKey: string;
  opening: ProjectOpening;
  // As it's known outside of the editor
  project: ProjectDetails;
  values: ProjectValues;
  // Changed somewhere else: for what's on the page, and for every step of its history
  onFollow: (follow: (step: ProjectValues, current: ProjectValues) => ProjectValues) => void;
  // Undo and Redo can't go back any further than this
  onForgetSteps: () => void;
  onSaved: (project: SavedProject) => void;
}

// Nobody reads it before Publish has arrived
function toDraft({ project, before, values, sent, hasReaders }: LivePage): ProjectDraft {
  return { before, values, sent, hasReaders: hasReaders && project.is_public };
}

// Saves a project while it's edited. What was changed here and somewhere else is never written over
// until the writer has chosen.
export function useProjectSaving(options: ProjectSavingOptions) {
  const { draftKey, opening, project, values, onFollow, onForgetSteps, onSaved } = options;
  const [status, setStatus] = useState<SaveStatus>("");
  const [problem, setProblem] = useState("");
  const [cancelledBefore] = useState(() => readCancelled(draftKey));
  const [saved, setSaved] = useState<SavedWork>(() => {
    const { before, start, sent, hasReaders, hadReaders } = opening;
    return { project, before, start, sent, hasReaders, hadReaders };
  });

  // Renamed in the sidebar, or changed on another device: the page follows
  const [knownProject, setKnownProject] = useState(project);
  if (project !== knownProject) {
    setKnownProject(project);
    if (isNewer(project, saved.project)) {
      const { before, start } = followProject({ ...saved, values }, project);
      const hasReaders = saved.hasReaders && project.is_public;
      const hadReaders = saved.hadReaders && project.is_public;
      setSaved({ ...saved, project, before, start, hasReaders, hadReaders });
      onFollow((step, current) => followInStep(step, { ...saved, values: current }, project));
    }
  }

  const pageRef = useRef<LivePage>({
    ...saved,
    values,
    noticed: values,
    cancelled: cancelledBefore,
    choice: null,
    isUnsure: opening.sent.length > 0,
    isGone: false,
    isLeft: false,
    isClosed: false,
  });
  // Two effects: words can be drawn before a save that has just been answered
  useLayoutEffect(() => {
    Object.assign(pageRef.current, saved);
  }, [saved]);
  useLayoutEffect(() => {
    pageRef.current.values = values;
  }, [values]);

  function updateSaved(changes: Partial<SavedWork>) {
    Object.assign(pageRef.current, changes);
    setSaved((current) => ({ ...current, ...changes }));
  }

  function getQuestion() {
    return getProjectQuestion(pageRef.current, pageRef.current.project);
  }

  // Before something is written: with no question open, the writer goes on from what's on the page,
  // for its readers too. Not for Undo and Redo: words from a private time still have to ask.
  function prepareToWrite() {
    const { project: current, before, hasReaders } = pageRef.current;
    if (getQuestion()) return;
    if (current.is_public && !hasReaders) onForgetSteps();
    if (current.is_public !== hasReaders || hasWordsToSave(before, current)) {
      updateSaved({ before: toProjectFormValues(current), hasReaders: current.is_public });
    }
  }

  const content = useMemo(() => ({ values, saved }), [values, saved]);
  const { isKept, keepDraft, closeDraft } = useEditDraft({
    key: draftKey,
    content,
    getDraft: () => {
      const page = pageRef.current;
      const title = page.values.title.trim() || page.project.title;
      // Without an answer, the database can have words that were taken back since
      const isOpen = page.sent.length > 0 || hasWordsToSave(page.values, page.project);
      return isOpen ? { title, content: toDraft(page) } : null;
    },
    isOutdated: !opening.isDraft,
  });

  const keepSession = useEffectEvent(() => {
    const { start, before, hadReaders, isClosed } = pageRef.current;
    if (isClosed) return;

    const session: ProjectSession = { start, before, hadReaders };
    writeSession(draftKey, session);
  });
  useEffect(() => {
    keepSession();
  }, [saved]);

  function keepCancelledWords(draft: ProjectDraft) {
    const cancelled = { title: draft.values.title, content: draft };
    pageRef.current.cancelled = cancelled;
    keepCancelled(draftKey, cancelled);
  }

  function follow(latest: ProjectDetails) {
    const page = pageRef.current;
    const { before, start, sent, hadReaders } = page;
    const followed = followProject(page, latest);
    page.values = followed.values;
    page.noticed = followed.values;
    onFollow((step, current) => followInStep(step, { before, start, sent, values: current }, latest));
    updateSaved({
      project: latest,
      before: followed.before,
      start: followed.start,
      hasReaders: page.hasReaders && latest.is_public,
      hadReaders: hadReaders && latest.is_public,
    });
    onSaved(latest);
  }

  const save = useEffectEvent(async (isStopped: () => boolean): Promise<SaveResult> => {
    const page = pageRef.current;
    const { choice } = page;
    page.choice = null;
    // Private can be chosen at any time
    if (getQuestion() && choice?.isPublic !== false) return "kept";

    try {
      const answer = await sendProject(
        {
          getWork: () => ({
            project: page.project,
            // Words that were changed somewhere else too wait for the writer, also when only Private is sent
            changes: getQuestion() === "newer" ? {} : getSaveableChanges(page.values, page.project),
          }),
          addSent: (changes) => {
            const isKnown = page.sent.some((item) => JSON.stringify(item) === JSON.stringify(changes));
            if (!isKnown) updateSaved({ sent: [...page.sent, changes].slice(-SENT_MAX) });
            // The tab can be closed before the answer arrives
            keepDraft();
          },
          onFollow: (latest) => {
            const shown = toProjectPayload(page.values);
            follow(latest);
            return getQuestion() ?? (hasWordsToSave(page.values, shown) ? "news" : null);
          },
          isUnsure: () => page.isUnsure,
          isStopped,
        },
        projectService,
        choice ? { is_public: choice.isPublic } : undefined,
      );

      if (answer.type === "stopped") return "nothing";
      page.isUnsure = false;
      if (answer.type === "gone") {
        page.isGone = true;
        // On the page its words can still be copied
        if (page.isLeft) forgetEdits(draftKey);
        setProblem("This project no longer exists. It may have been deleted.");
        return "kept";
      }
      if (answer.type === "question") {
        keepDraft();
        return "kept";
      }

      const { sent } = page;
      // The page can know a version by now that's newer than the answer
      if (answer.type === "saved" && !isNewer(page.project, answer.project)) {
        updateSaved({
          project: { ...page.project, ...answer.project },
          before: followProject(page, answer.project).before,
          hasReaders: answer.project.is_public,
        });
        onSaved(answer.project);
      }
      updateSaved({ sent: [] });
      if (choice) choice.isSaved = page.project.is_public === choice.isPublic;
      if (page.cancelled) {
        // They come back over what's saved now
        const words = page.cancelled.content as ProjectDraft;
        const { before, values: followed } = followProject({ ...words, start: words.before, sent }, page.project);
        keepCancelledWords({ ...words, before, values: followed, sent: [] });
      }
      setProblem("");
      keepSession();
      keepDraft();
      if (getQuestion() || Object.keys(validateProject(page.values)).length > 0) return "kept";
      return answer.type === "saved" || answer.isSaved ? "saved" : "nothing";
    } catch (error) {
      if (isStopped()) return "nothing";
      if (choice) {
        choice.error = error;
        // Private stays chosen until it has arrived
        if (!choice.isPublic && !isRefused(error)) page.choice ??= choice;
      } else if (isRefused(error)) {
        setProblem(getErrorMessage(error));
        return "kept";
      }
      page.isUnsure ||= !isRefused(error);
      return "failed";
    }
  });

  const saverRef = useRef<Autosaver | null>(null);
  const begin = useEffectEvent((saver: Autosaver) => {
    const page = pageRef.current;
    // Words that came back, or an answer that never did
    if (!getQuestion() && (page.isUnsure || hasWordsToSave(page.values, page.project))) saver.change(true);
  });
  useEffect(() => {
    const saver = createAutosaver({ key: draftKey, save: (isStopped) => save(isStopped), onStatus: setStatus });
    const page = pageRef.current;
    saverRef.current = saver;
    page.isLeft = false;
    begin(saver);
    const handleHidden = () => {
      if (document.hidden) void saver.flush();
    };
    document.addEventListener("visibilitychange", handleHidden);

    return () => {
      document.removeEventListener("visibilitychange", handleHidden);
      page.isLeft = true;
      if (page.isGone) forgetEdits(draftKey);
      else saver.leave();
    };
  }, [draftKey]);

  function hasChanged() {
    const { values: written, start } = pageRef.current;
    return hasWordsToSave(written, toProjectPayload(start));
  }

  // Cancel would show others words from a time when only the writer could read them
  function wouldReveal() {
    const { project: current, start, hadReaders } = pageRef.current;
    return current.is_public && !hadReaders && hasWordsToSave(start, current);
  }

  const noticeProject = useEffectEvent(() => {
    const { values: written, project: current } = pageRef.current;
    const hasChanges = Object.keys(getSaveableChanges(written, current)).length > 0;
    // What the page was asking about can have been undone somewhere else
    if (hasChanges && !getQuestion() && !saverRef.current?.isBusy()) saverRef.current?.change();
  });
  useEffect(() => {
    noticeProject();
  }, [saved.project]);

  const noticeChange = useEffectEvent(() => {
    const page = pageRef.current;
    const saver = saverRef.current;
    // What only followed another version has nothing new to save
    const isWritten = hasWordsToSave(page.values, toProjectPayload(page.noticed));
    page.noticed = page.values;
    // The cancelled changes couldn't come back without taking these away
    if (page.cancelled && hasChanged()) {
      page.cancelled = null;
      removeCancelled(draftKey);
    }
    // Nothing is sent until the writer has chosen
    if (isWritten && !getQuestion()) saver?.change();
  });
  useEffect(() => {
    noticeChange();
  }, [values]);

  // For what others shouldn't read a moment longer
  function saveNow() {
    saverRef.current?.change(true);
  }

  // Whether everything is saved now
  async function finish() {
    setProblem("");
    saveNow();
    const result = await saverRef.current?.flush();
    if (result === "failed") {
      setProblem("Your changes couldn't be saved yet. This page keeps trying, so please leave it open.");
    }
    return result === "" || result === "saved";
  }

  // Whether it's saved. Otherwise the writer reads why. Only Private is tried again later.
  async function choose(isPublic: boolean) {
    const page = pageRef.current;
    if (isPublic) {
      if (getQuestion()) {
        setProblem("Please choose first which words to keep.");
        return false;
      }
      // Words of its entries that are still on their way were written for nobody else
      if (!(await waitForSave(getDraftKey(page.project.owner_id, "lore", ""), LORE_WAIT_MS))) {
        setProblem("Some of your lore isn't saved yet. Please try again in a moment.");
        return false;
      }
      updateSaved({ hasReaders: true });
    }
    const choice: Choice = { isPublic, isSaved: false };
    page.choice = choice;
    await finish();
    if (choice.error && !isRefused(choice.error)) {
      // Only the answer can have got lost. Then the project has it already.
      await saverRef.current?.flush();
      choice.isSaved = !page.isUnsure && page.project.is_public === isPublic;
    }
    if (choice.isSaved) return true;

    updateSaved({ hasReaders: page.hasReaders && page.project.is_public });
    if (!isPublic && page.choice) {
      setProblem("The project couldn't be made private yet. This page keeps trying, so please leave it open.");
    } else if (choice.error) {
      setProblem(getErrorMessage(choice.error));
    } else if (isPublic && !getQuestion() && !page.isGone) {
      setProblem("This project was changed somewhere else. Please look at it once more before you publish it.");
    }
    return false;
  }

  function keepMine() {
    const { project: current, hasReaders } = pageRef.current;
    // That others can read it by now is a question of its own
    const isAgreed = hasReaders || getQuestion() === "public";
    // These words, but not the ones before them
    if (isAgreed && !hasReaders) onForgetSteps();
    updateSaved({ before: toProjectFormValues(current), hasReaders: current.is_public && isAgreed });
    setProblem("");
    saveNow();
  }

  // `takeBack`: puts the beginning back on the page
  async function cancel(takeBack: () => void) {
    const page = pageRef.current;
    if (page.isGone) return true;

    // At once: without a connection it can take long until the page closes
    if (hasChanged()) keepCancelledWords(toDraft(page));
    // What was changed somewhere else is part of the beginning by now
    updateSaved({ before: toProjectFormValues(page.project), hasReaders: page.project.is_public });
    takeBack();
    return finish();
  }

  // Nothing is written here from now on. False: the writer has left and come back, and is writing on
  // in another editor.
  function close() {
    if (saverRef.current?.isReplaced()) return false;

    pageRef.current.isClosed = true;
    saverRef.current?.stop();
    closeDraft();
    endSession(draftKey);
    return true;
  }

  return {
    project: saved.project,
    start: saved.start,
    question: getProjectQuestion({ ...saved, values }, saved.project),
    status,
    problem,
    isKept,
    isUnsure: () => pageRef.current.isUnsure,
    wouldReveal,
    prepareToWrite,
    setProblem,
    finish,
    choose,
    keepMine,
    cancel,
    close,
  };
}
