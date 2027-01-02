import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useEditDraft } from "../../../shared/hooks/useEditDraft.ts";
import { usePageReturn } from "../../../shared/hooks/usePageReturn.ts";
import { createAutosaver } from "../../../shared/utils/autosaver.ts";
import type { Autosaver, SaveResult, SaveStatus } from "../../../shared/utils/autosaver.ts";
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
import { profileService } from "../services/profileService.ts";
import type { Profile } from "../services/profileService.ts";
import { followInStep, followProfile, hasWordsToSave, isContested } from "../utils/profileDraft.ts";
import type { ProfileDraft, ProfileOpening, ProfileSession, ProfileWork } from "../utils/profileDraft.ts";
import { getSaveableChanges, toProfileFormValues, toProfilePayload, validateProfile } from "../utils/profileValidation.ts";
import type { ProfileValues } from "../utils/profileValidation.ts";
import { showSavedProfile } from "../utils/savedProfile.ts";

const DRAFT_TITLE = "Your profile";
// On a bad connection there can be many requests without an answer
const SENT_MAX = 100;

// What moves along with every save
interface SavedWork extends Omit<ProfileWork, "values"> {
  // The newest version that's known here
  profile: Profile;
}

// The page as it is right now. It's saved from here, also after its writer has gone somewhere else.
interface LivePage extends SavedWork {
  values: ProfileValues;
  // As the autosave last heard of them
  noticed: ProfileValues;
  // The changes that Cancel took away. They can come back until something else is written.
  cancelled: NewDraft | null;
  // How many saves have begun
  saveCount: number;
  // Its account was deleted somewhere else
  isGone: boolean;
  // Its writer has gone to another page. It can still be saving.
  isLeft: boolean;
  isClosed: boolean;
}

interface ProfileSavingOptions {
  draftKey: string;
  opening: ProfileOpening;
  // As it was when the editor opened. From then on only this hook knows which version is the newest.
  profile: Profile;
  values: ProfileValues;
  // Changed somewhere else: for what's on the page, and for every step of its history
  onFollow: (follow: (step: ProfileValues, current: ProfileValues) => ProfileValues) => void;
}

// Saves the profile while it's edited. What was changed here and somewhere else is never written
// over until the writer has chosen. A profile has no date of its last change, so every save looks at
// the saved version first.
export function useProfileSaving({ draftKey, opening, profile, values, onFollow }: ProfileSavingOptions) {
  const [status, setStatus] = useState<SaveStatus>("");
  const [problem, setProblem] = useState("");
  const [cancelledBefore] = useState(() => readCancelled(draftKey));
  const [saved, setSaved] = useState<SavedWork>(() => {
    const { before, start, sent } = opening;
    return { profile, before, start, sent };
  });

  const pageRef = useRef<LivePage>({
    ...saved,
    values,
    noticed: values,
    cancelled: cancelledBefore,
    saveCount: 0,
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

  function hasQuestion() {
    return isContested(pageRef.current, pageRef.current.profile);
  }

  // Before something is written: with no question open, the writer goes on from what's on the page
  function prepareToWrite() {
    const { profile: current, before } = pageRef.current;
    if (!hasQuestion() && hasWordsToSave(before, current)) {
      updateSaved({ before: toProfileFormValues(current) });
    }
  }

  const content = useMemo(() => ({ values, saved }), [values, saved]);
  const { isKept, keepDraft, closeDraft } = useEditDraft({
    key: draftKey,
    content,
    getDraft: () => {
      const { profile: current, before, values: written, sent } = pageRef.current;
      // Without an answer, the database can have words that were taken back since
      const isOpen = sent.length > 0 || hasWordsToSave(written, current);
      const draft: ProfileDraft = { before, values: written, sent };
      return isOpen ? { title: DRAFT_TITLE, content: draft } : null;
    },
    isOutdated: !opening.isDraft,
  });

  const keepSession = useEffectEvent(() => {
    const { start, before, isClosed } = pageRef.current;
    if (isClosed) return;

    const session: ProfileSession = { start, before };
    writeSession(draftKey, session);
  });
  useEffect(() => {
    keepSession();
  }, [saved]);

  function keepCancelledWords(draft: ProfileDraft) {
    const cancelled = { title: DRAFT_TITLE, content: draft };
    pageRef.current.cancelled = cancelled;
    keepCancelled(draftKey, cancelled);
  }

  // The page goes on over this version, which can have been changed somewhere else
  function follow(latest: Profile) {
    const page = pageRef.current;
    const { before, start, sent } = page;
    const followed = followProfile(page, latest);
    page.values = followed.values;
    page.noticed = followed.values;
    onFollow((step, current) => followInStep(step, { before, start, sent, values: current }, latest));
    updateSaved({ profile: latest, before: followed.before, start: followed.start });
    showSavedProfile(latest);
  }

  function handleGone(): SaveResult {
    pageRef.current.isGone = true;
    // On the page its words can still be copied
    if (pageRef.current.isLeft) forgetEdits(draftKey);
    setProblem("This profile no longer exists. Its account may have been deleted.");
    return "kept";
  }

  const save = useEffectEvent(async (isStopped: () => boolean): Promise<SaveResult> => {
    const page = pageRef.current;
    page.saveCount += 1;
    if (hasQuestion()) return "kept";

    // A request has failed, and nobody knows whether it arrived
    const isUnsure = page.sent.length > 0;
    if (!isUnsure && !hasWordsToSave(page.values, page.profile)) return "nothing";

    // Before the first answer: Log out asks about words that couldn't be saved
    keepDraft();
    try {
      const latest = await profileService.getLatestProfile(page.profile.id);
      if (isStopped()) return "nothing";
      if (!latest) return handleGone();
      follow(latest);
      if (hasQuestion()) {
        keepDraft();
        return "kept";
      }

      const changes = getSaveableChanges(page.values, latest);
      const hasChanges = Object.keys(changes).length > 0;
      if (hasChanges) {
        updateSaved({ sent: [...page.sent, changes].slice(-SENT_MAX) });
        // The tab can be closed before the answer arrives
        keepDraft();
        const answer = await profileService.saveProfile(page.profile.id, changes);
        if (isStopped()) return "nothing";
        if (!answer) return handleGone();
        follow(answer);
      }

      const { sent } = page;
      updateSaved({ sent: [] });
      if (page.cancelled) {
        // They come back over what's saved now
        const words = page.cancelled.content as ProfileDraft;
        const followed = followProfile({ ...words, start: words.before, sent }, page.profile);
        keepCancelledWords({ before: followed.before, values: followed.values, sent: [] });
      }
      setProblem("");
      keepSession();
      keepDraft();
      if (hasQuestion() || Object.keys(validateProfile(page.values)).length > 0) return "kept";
      return hasChanges || isUnsure ? "saved" : "nothing";
    } catch (error) {
      if (isStopped()) return "nothing";
      if (isRefused(error)) {
        setProblem(getErrorMessage(error));
        return "kept";
      }
      return "failed";
    }
  });

  const saverRef = useRef<Autosaver | null>(null);
  const begin = useEffectEvent((saver: Autosaver) => {
    const page = pageRef.current;
    // Words that came back, or an answer that never did
    if (!hasQuestion() && (page.sent.length > 0 || hasWordsToSave(page.values, page.profile))) saver.change(true);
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

  // When the editor opens and when the writer comes back to it. An answer that a save from here has
  // overtaken would be older than the page.
  const [lookCount, setLookCount] = useState(0);
  usePageReturn(useCallback(() => setLookCount((count) => count + 1), []));
  const lookForNews = useEffectEvent(async () => {
    const page = pageRef.current;
    const { saveCount } = page;
    if (saverRef.current?.isBusy()) return;

    const latest = await profileService.getLatestProfile(page.profile.id).catch(() => null);
    if (latest && page.saveCount === saveCount && !page.isLeft && !page.isClosed) follow(latest);
  });
  useEffect(() => {
    void lookForNews();
  }, [lookCount]);

  function hasChanged() {
    const { values: written, start } = pageRef.current;
    return hasWordsToSave(written, toProfilePayload(start));
  }

  const noticeProfile = useEffectEvent(() => {
    const { values: written, profile: current } = pageRef.current;
    const hasChanges = Object.keys(getSaveableChanges(written, current)).length > 0;
    // What the page was asking about can have been undone somewhere else
    if (hasChanges && !hasQuestion() && !saverRef.current?.isBusy()) saverRef.current?.change();
  });
  useEffect(() => {
    noticeProfile();
  }, [saved.profile]);

  const noticeChange = useEffectEvent(() => {
    const page = pageRef.current;
    // What only followed another version has nothing new to save
    const isWritten = hasWordsToSave(page.values, toProfilePayload(page.noticed));
    page.noticed = page.values;
    // The cancelled changes couldn't come back without taking these away
    if (page.cancelled && hasChanged()) {
      page.cancelled = null;
      removeCancelled(draftKey);
    }
    // Nothing is sent until the writer has chosen
    if (isWritten && !hasQuestion()) saverRef.current?.change();
  });
  useEffect(() => {
    noticeChange();
  }, [values]);

  // Whether everything is saved now
  async function finish() {
    setProblem("");
    saverRef.current?.change(true);
    const result = await saverRef.current?.flush();
    if (result === "failed") {
      setProblem("Your changes couldn't be saved yet. This page keeps trying, so please leave it open.");
    }
    return result === "" || result === "saved";
  }

  function keepMine() {
    updateSaved({ before: toProfileFormValues(pageRef.current.profile) });
    setProblem("");
    saverRef.current?.change(true);
  }

  // `takeBack`: puts the beginning back on the page
  async function cancel(takeBack: () => void) {
    const page = pageRef.current;
    if (page.isGone) return true;

    // At once: without a connection it can take long until the page closes
    if (hasChanged()) keepCancelledWords({ before: page.before, values: page.values, sent: page.sent });
    // What was changed somewhere else is part of the beginning by now
    updateSaved({ before: toProfileFormValues(page.profile) });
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
    profile: saved.profile,
    start: saved.start,
    hasQuestion: isContested({ ...saved, values }, saved.profile),
    status,
    problem,
    isKept,
    prepareToWrite,
    finish,
    keepMine,
    cancel,
    close,
  };
}
