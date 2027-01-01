import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useEditDraft } from "../../../shared/hooks/useEditDraft.ts";
import { createAutosaver } from "../../../shared/utils/autosaver.ts";
import type { Autosaver, SaveResult, SaveStatus } from "../../../shared/utils/autosaver.ts";
import type { NewDraft } from "../../../shared/utils/editDraft.ts";
import {
  endSession,
  keepCancelled,
  readCancelled,
  readSession,
  removeCancelled,
  writeSession,
} from "../../../shared/utils/editSession.ts";
import { forgetEdits } from "../../../shared/utils/forgetEdits.ts";
import { isRefused } from "../../../shared/utils/getErrorMessage.ts";
import { loreService } from "../services/loreService.ts";
import type { LinkedLore, LoreDetails, ProjectLoreEntry } from "../services/loreService.ts";
import { getEntryTitle } from "../utils/entryTitle.ts";
import type { LinkedLoreById } from "../utils/linkedLore.ts";
import {
  followVersion,
  getNameRule,
  getSaveableWork,
  getWordsPrint,
  hasKnownWords,
  overrideEntry,
  toLoreFormValues,
} from "../utils/loreChanges.ts";
import type { LoreBase, LorePayload, LoreWork, SentWords } from "../utils/loreChanges.ts";
import { hasSameContent } from "../utils/loreDraft.ts";
import type { LoreDraft, LoreOpening, LoreSession } from "../utils/loreDraft.ts";
import { getLoreSaveErrorMessage } from "../utils/loreValidation.ts";
import type { LoreValues } from "../utils/loreValidation.ts";
import { sendLore } from "../utils/sendLore.ts";
import { isNewer } from "../utils/shownEntry.ts";
import { getStoredRows } from "../utils/storedFields.ts";
import type { StoredRow } from "../utils/storedFields.ts";
import { isEffectivelyPublic } from "../utils/visibility.ts";

// What moves along with every save
interface SavingBase extends LoreBase {
  // Outside of the fields, what Cancel goes back to
  startValues: LoreValues;
  sent: SentWords[];
}

interface PageWords {
  values: LoreValues;
  rows: StoredRow[];
  beginning: StoredRow[];
  origins: Record<string, string>;
  hidesTags: boolean;
}

// Something that's saved at once, with whatever else has changed: who reads the entry, or its place
interface Choice {
  changes: LorePayload;
  // The names that belong to it
  facts?: Partial<Pick<LoreDetails, "project" | "folder">>;
  isSaved: boolean;
  error?: unknown;
}

// The page as it is right now. It's saved from here, also after its writer has gone somewhere else.
interface LivePage extends SavingBase, PageWords {
  hasReaderNames: boolean;
  // The writer knows that others can read the entry
  hasReaders: boolean;
  // Cancel has just taken everything back, maybe to an entry without a name
  isCancelled: boolean;
  // The words that Cancel took away. They can come back until something else is written.
  cancelled: NewDraft | null;
  newerEntry: LoreDetails | null;
  choice: Choice | null;
  // A request has failed, so nobody knows whether it arrived
  isUnsure: boolean;
  // Another project is being loaded, and then the page changes to it
  moving: Promise<void> | null;
  // For the lists, once it has moved
  row: ProjectLoreEntry | null;
  // Deleted somewhere else
  isGone: boolean;
  // Its writer has gone to another page. It can still be saving.
  isLeft: boolean;
  isClosed: boolean;
}

interface LoreSavingOptions {
  draftKey: string;
  opening: LoreOpening;
  // As it's known outside of the editor
  entry: LoreDetails;
  words: PageWords;
  linkedLore: LinkedLoreById;
  projects: LoreDetails["project"][];
  setValues: (change: (values: LoreValues) => LoreValues) => void;
  // Undo and Redo don't bring back what was written before others could read the entry
  onForgetSteps: () => void;
  loadProject: (id: string) => Promise<void>;
  // `row`: for the lists. Null when it was only found out how the entry is saved now.
  onSaved: (entry: LoreDetails, row: ProjectLoreEntry | null, linkedLore: LinkedLore[]) => void;
  // Somebody has written somewhere else, and these words can't be saved until the writer has chosen
  onConflict: (newer: LoreDetails, savedRows: StoredRow[]) => void;
  // The same while nothing waits here: the editor can begin anew with the newer words
  onOutdated: () => void;
}

function toContent({ savedEntry, savedRows }: LoreBase): LoreWork {
  return { savedEntry, savedRows, values: toLoreFormValues(savedEntry, savedRows), rows: savedRows };
}

function toDraft(page: LivePage): LoreDraft {
  const { values, rows, savedEntry, savedRows, origins, hidesTags, hasReaderNames, hasReaders, sent } = page;
  return { values, rows, savedEntry, savedRows, origins, hidesTags, hasReaderNames, hasReaders, sent };
}

function isAllSaved(page: LivePage) {
  return hasSameContent(page, toContent(page));
}

function getSaveable(page: LivePage) {
  return getSaveableWork(page, { origins: page.origins, isNameless: page.isCancelled });
}

// Saves an entry while it's written. The page goes on over each version it has saved, and a newer
// one from somewhere else is never written over until the writer has chosen.
export function useLoreSaving(options: LoreSavingOptions) {
  const { draftKey, opening, entry, words, linkedLore, projects, setValues } = options;
  const { onForgetSteps, loadProject, onSaved, onConflict, onOutdated } = options;
  const { values, rows, beginning, origins, hidesTags } = words;
  const [status, setStatus] = useState<SaveStatus>("");
  const [problem, setProblem] = useState("");
  const [newerEntry, setNewerEntry] = useState(opening.newerEntry);
  // Nobody has written anything else, but others can read the entry by now
  const [isNewlyPublic, setIsNewlyPublic] = useState(opening.isNewlyPublic);
  const [cancelledBefore] = useState(() => readCancelled(draftKey));
  const [base, setBase] = useState<SavingBase>(() => ({
    savedEntry: opening.savedEntry,
    savedRows: opening.savedRows,
    startValues: opening.start.values,
    sent: opening.sent,
  }));

  // Renamed or moved in the sidebar meanwhile: the page follows
  const [knownEntry, setKnownEntry] = useState(entry);
  if (entry !== knownEntry) {
    const { follow, ...followed } = followVersion(base, entry, base.sent);
    setKnownEntry(entry);
    setBase({ ...base, ...followed, startValues: follow(base.startValues) });
    setValues(follow);
  }

  const pageRef = useRef<LivePage>({
    ...base,
    ...words,
    hasReaderNames: opening.hasReaderNames,
    hasReaders: isEffectivelyPublic(opening.savedEntry) && !opening.isNewlyPublic,
    isCancelled: false,
    cancelled: cancelledBefore,
    newerEntry: opening.newerEntry,
    choice: null,
    isUnsure: false,
    moving: null,
    row: null,
    isGone: false,
    isLeft: false,
    isClosed: false,
  });
  // Two effects: words can be drawn before a save that has just been answered
  useLayoutEffect(() => {
    Object.assign(pageRef.current, base);
  }, [base]);
  useLayoutEffect(() => {
    Object.assign(pageRef.current, { values, rows, beginning, origins, hidesTags, isCancelled: false });
  }, [values, rows, beginning, origins, hidesTags]);

  function updateBase(changes: Partial<SavingBase>) {
    Object.assign(pageRef.current, changes);
    setBase((current) => ({ ...current, ...changes }));
  }

  const content = useMemo(() => ({ values, rows, base }), [values, rows, base]);
  const { isKept, keepDraft, closeDraft } = useEditDraft({
    key: draftKey,
    content,
    getDraft: () => {
      const page = pageRef.current;
      const title = getEntryTitle({ id: entry.id, title: page.values.title.trim() || page.savedEntry.title });
      return isAllSaved(page) ? null : { title, content: toDraft(page) };
    },
    isOutdated: !opening.isDraft,
  });

  const keepSession = useEffectEvent(() => {
    const page = pageRef.current;
    if (page.isClosed) return;

    const session: LoreSession = {
      start: { ...opening.start, values: page.startValues, rows: page.beginning, origins: page.origins },
      rows: page.rows,
      known: toLoreFormValues(page.savedEntry, page.savedRows),
      print: getWordsPrint(page.savedEntry),
      sent: page.sent,
    };
    writeSession(draftKey, session);
  });
  useEffect(() => {
    keepSession();
  }, [base, beginning, origins]);
  useEffect(() => {
    // Not when the entry was deleted, or after a logout
    const keepNow = () => {
      if (readSession(draftKey)) keepSession();
    };
    window.addEventListener("pagehide", keepNow);
    document.addEventListener("visibilitychange", keepNow);

    return () => {
      window.removeEventListener("pagehide", keepNow);
      document.removeEventListener("visibilitychange", keepNow);
      keepNow();
    };
  }, [draftKey]);

  // The page of another project has an editor of its own, which begins with what's kept here
  async function moveTo(projectId: string) {
    const page = pageRef.current;
    await loadProject(projectId);
    keepDraft();
    page.moving = null;
    flushSync(() => onSaved(page.savedEntry, page.row, [...linkedLore.values()]));
  }

  function tellPage(row: ProjectLoreEntry | null) {
    const page = pageRef.current;
    page.row = row ?? page.row;
    // Until then it goes on in the project it still shows
    if (page.moving) return;

    if (page.savedEntry.project_id !== entry.project_id && !page.isLeft) {
      page.moving = moveTo(page.savedEntry.project_id);
    } else {
      onSaved(page.savedEntry, row, [...linkedLore.values()]);
    }
  }

  function keepCancelledWords(content: LoreDraft) {
    const title = getEntryTitle({ id: entry.id, title: content.values.title });
    pageRef.current.cancelled = { title, content };
    keepCancelled(draftKey, { title, content });
  }

  function setConflict(newer: LoreDetails | null, isOnlyPublic = false) {
    pageRef.current.newerEntry = newer;
    setNewerEntry(newer);
    setIsNewlyPublic(isOnlyPublic);
  }

  // Others can read the entry by now, and words are waiting here from before that
  function hasPrivateWords() {
    const page = pageRef.current;
    return isEffectivelyPublic(page.savedEntry) && !page.hasReaders && !isAllSaved(page);
  }

  // False when the writer has to choose first
  function checkReaders() {
    if (hasPrivateWords()) return false;
    const page = pageRef.current;
    const isPublic = isEffectivelyPublic(page.savedEntry);
    if (isPublic && !page.hasReaders) onForgetSteps();
    page.hasReaders = isPublic;
    return true;
  }

  const save = useEffectEvent(async (isStopped: () => boolean): Promise<SaveResult> => {
    const page = pageRef.current;
    const { choice } = page;
    page.choice = null;
    if (page.newerEntry) return "kept";
    // Still waiting after Private was refused
    if (choice?.changes.is_public !== false && hasPrivateWords()) {
      setConflict(page.savedEntry, true);
      keepDraft();
      return "kept";
    }

    try {
      const answer = await sendLore(
        {
          getWork: () => getSaveable(page),
          getNameRule: (work, changes) => {
            const project = projects.find(({ id }) => id === changes.project_id) ?? work.savedEntry.project;
            return getNameRule(work, { choice: changes, project, linkedLore, hasReaderNames: page.hasReaderNames });
          },
          getSent: () => page.sent,
          setSent: (sent) => {
            updateBase({ sent });
            // The tab can be closed before the answer arrives
            keepSession();
            keepDraft();
          },
          onFollow: (latest, sent) => {
            const { follow, ...followed } = followVersion(page, latest, sent);
            page.values = follow(page.values);
            setValues(follow);
            updateBase({ ...followed, startValues: follow(page.startValues) });
            tellPage(null);
            return checkReaders();
          },
          isUnsure: () => page.isUnsure,
          isStopped,
        },
        loreService,
        choice?.changes,
      );

      if (answer.type === "stopped") return "nothing";
      page.isUnsure = false;
      if (answer.type === "gone") {
        page.isGone = true;
        // On the page its words can still be copied
        if (page.isLeft) forgetEdits(draftKey);
        setProblem("This entry no longer exists. It may have been deleted.");
        return "kept";
      }
      if (answer.type === "newer") {
        setConflict(answer.entry, answer.isNewlyPublic);
        if (!answer.isNewlyPublic) onConflict(answer.entry, page.savedRows);
        keepDraft();
        return "kept";
      }

      if (answer.type === "saved") {
        const savedEntry = { ...answer.work.savedEntry, ...choice?.facts };
        updateBase({ savedEntry, savedRows: answer.work.savedRows, sent: [] });
        page.hasReaders = isEffectivelyPublic(savedEntry);
        if (choice) choice.isSaved = true;
        tellPage(answer.row);
      } else {
        updateBase({ sent: [] });
      }
      if (page.cancelled) {
        // They come back over what's saved now
        const { savedEntry, savedRows } = page;
        keepCancelledWords({ ...(page.cancelled.content as LoreDraft), savedEntry, savedRows, sent: [] });
      }
      setProblem("");
      keepSession();
      keepDraft();
      if (!hasSameContent(page, getSaveable(page))) return "kept";
      return answer.type === "saved" || answer.isSaved ? "saved" : "nothing";
    } catch (error) {
      if (isStopped()) return "nothing";
      if (choice) {
        choice.error = error;
        // Private stays chosen until it has arrived
        if (choice.changes.is_public === false && !isRefused(error)) page.choice ??= choice;
      } else if (isRefused(error)) {
        setProblem(getLoreSaveErrorMessage(error));
        return "kept";
      }
      page.isUnsure ||= !isRefused(error);
      return "failed";
    }
  });

  const saverRef = useRef<Autosaver | null>(null);
  const begin = useEffectEvent((saver: Autosaver) => {
    // Words that came back
    if (!pageRef.current.newerEntry && !isAllSaved(pageRef.current)) saver.change(true);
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
    const page = pageRef.current;
    return !hasSameContent(page, { values: page.startValues, rows: page.beginning });
  }

  // Cancel would show others words from a time when only the writer could read them
  function wouldReveal() {
    const page = pageRef.current;
    const isNews = !hasSameContent(toContent(page), { values: page.startValues, rows: page.beginning });
    return isEffectivelyPublic(page.savedEntry) && !opening.start.hasReaderNames && isNews;
  }

  const noticeChange = useEffectEvent(() => {
    const page = pageRef.current;
    const saver = saverRef.current;
    // The cancelled words couldn't come back without taking these away
    if (page.cancelled && hasChanged()) {
      page.cancelled = null;
      removeCancelled(draftKey);
    }
    // Nothing is sent until the writer has chosen which words to keep
    if (page.newerEntry) return;
    // "kept": what couldn't be saved can have been taken back
    if (saver?.isBusy() || saver?.getStatus() === "kept" || !isAllSaved(page)) saver?.change();
  });
  useEffect(() => {
    noticeChange();
  }, [values, rows]);

  // Loaded again behind the page, and with other words
  const checkVersion = useEffectEvent(() => {
    const page = pageRef.current;
    if (page.newerEntry) return;
    if (!checkReaders()) {
      setConflict(page.savedEntry, true);
      keepDraft();
      return;
    }
    if (hasKnownWords(entry, page, page.sent) || !isNewer(entry, page.savedEntry)) return;
    // At once, so no letter that's typed meanwhile gets lost
    if (isAllSaved(page) && !saverRef.current?.isBusy()) queueMicrotask(() => flushSync(onOutdated));
  });
  useEffect(() => {
    checkVersion();
  }, [entry]);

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
      setProblem("Your words couldn't be saved yet. This page keeps trying, so please leave it open.");
    }
    return result === "" || result === "saved";
  }

  // Whether it's saved. Otherwise the writer reads why. Only Private is tried again later.
  async function choose(changes: LorePayload, facts?: Choice["facts"]) {
    const page = pageRef.current;
    // With Private there's nothing left to ask
    if (page.newerEntry && isNewlyPublic && changes.is_public === false) {
      setConflict(null);
    }
    if (page.newerEntry) {
      setProblem(
        isNewlyPublic
          ? "Please save your changes first, or make the entry private."
          : "Please choose first which words to keep.",
      );
      return false;
    }

    const choice: Choice = { changes, facts, isSaved: false };
    page.choice = choice;
    if (isEffectivelyPublic({ ...page.savedEntry, ...facts, ...changes })) page.hasReaders = true;
    saveNow();
    await finish();
    if (choice.error && !isRefused(choice.error)) {
      // Only the answer can have got lost. Then the entry has it already.
      await saverRef.current?.flush();
      choice.isSaved =
        !page.isUnsure &&
        Object.entries(page.savedEntry).every(([name, now]) => !(name in changes) || changes[name as keyof LorePayload] === now);
    }
    await page.moving;
    if (!choice.isSaved) page.hasReaders &&= isEffectivelyPublic(page.savedEntry);
    if (!choice.isSaved && page.choice) {
      setProblem("The entry couldn't be made private yet. This page keeps trying, so please leave it open.");
    } else if (!choice.isSaved && choice.error) {
      setProblem(getLoreSaveErrorMessage(choice.error));
    }
    return choice.isSaved;
  }

  function keepMine() {
    const page = pageRef.current;
    const newer = page.newerEntry;
    if (!newer) return;

    const { values: newValues, savedEntry, savedRows } = overrideEntry(page, newer);
    page.values = newValues;
    setValues(() => newValues);
    updateBase({ savedEntry, savedRows });
    // That others can read it by now is a question of its own
    const isPublic = isEffectivelyPublic(savedEntry);
    const isAgreed = page.hasReaders || isNewlyPublic || !isPublic;
    // These words, but not the ones before them
    if (isPublic && isAgreed && !page.hasReaders) onForgetSteps();
    page.hasReaders = isPublic && isAgreed;
    setConflict(isAgreed ? null : savedEntry, !isAgreed);
    setProblem("");
    if (isAgreed) saveNow();
  }

  // `takeBack`: puts the beginning back on the page
  async function cancel(takeBack: () => void) {
    const page = pageRef.current;
    if (page.isGone) return true;

    // At once: without a connection it can take long until the page closes
    if (hasChanged()) keepCancelledWords(toDraft(page));

    // The newer words of somebody else stay
    if (page.newerEntry && !isNewlyPublic) {
      updateBase({ savedEntry: page.newerEntry, savedRows: getStoredRows(page.newerEntry) });
      tellPage(null);
      return true;
    }

    setConflict(null);
    page.hasReaders = isEffectivelyPublic(page.savedEntry);
    takeBack();
    page.isCancelled = true;
    page.hasReaderNames = opening.start.hasReaderNames;
    saveNow();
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
    savedEntry: base.savedEntry,
    startValues: base.startValues,
    status,
    problem,
    newerEntry,
    isNewlyPublic,
    isKept,
    isUnsure: () => pageRef.current.isUnsure,
    wouldReveal,
    setProblem,
    saveNow,
    finish,
    choose,
    keepMine,
    cancel,
    close,
  };
}
