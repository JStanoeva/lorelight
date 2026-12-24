import { useCallback, useEffect, useRef, useState } from "react";
import { useInView } from "../../../shared/hooks/useInView.ts";
import { useIsPageVisible } from "../../../shared/hooks/useIsPageVisible.ts";
import { useHomeMotion } from "./useHomeMotion.ts";

// The bottom 15% of the screen doesn't count as on screen yet
const STAGE_MARGIN = "0px 0px -15% 0px";

interface ShowcaseScript {
  // All in ms
  cues: number[];
  finalCue: number;
  loopMs: number;
}

interface PausedWait {
  time: number;
  runId: number;
  wait: number;
}

// Plays a showcase script: waits for the next of `cues` (ms) with one timeout at a time, then
// stores it as `time`; CSS animates each change. A pause keeps the time left until the next cue.
export function useShowcasePlayback({ cues, finalCue, loopMs }: ShowcaseScript) {
  const { isMotionAllowed, prefersReducedMotion } = useHomeMotion();
  const [setStageElement, isInView] = useInView(STAGE_MARGIN);
  const isPageVisible = useIsPageVisible();
  // The last cue reached, in ms (0 = the empty stage at the start of a loop)
  const [time, setTime] = useState(0);
  const [isStill, setIsStill] = useState(false);
  // Bumped by Replay and used as a key, so every CSS animation restarts
  const [runId, setRunId] = useState(0);
  const pausedWaitRef = useRef<PausedWait | null>(null);

  // A still of the finished picture under reduced motion. A guarded setState during render is
  // allowed: React re-renders first.
  if (prefersReducedMotion && !isStill) {
    setTime(finalCue);
    setIsStill(true);
  }

  const isRunning = isMotionAllowed && isInView && isPageVisible;

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const nextCue = cues.find((cue) => cue > time) ?? loopMs;
    const saved = pausedWaitRef.current;
    // Resume a paused wait only if it belongs to this exact moment of this run
    const wait =
      saved && saved.time === time && saved.runId === runId ? saved.wait : nextCue - time;
    pausedWaitRef.current = null;

    const startedAt = performance.now();
    let hasFired = false;
    const timerId = setTimeout(() => {
      hasFired = true;
      if (nextCue >= loopMs) {
        setTime(0);
        setIsStill(false);
      } else {
        setTime(nextCue);
      }
    }, wait);

    return () => {
      clearTimeout(timerId);
      if (!hasFired) {
        const left = Math.max(0, wait - (performance.now() - startedAt));
        pausedWaitRef.current = { time, runId, wait: left };
      }
    };
  }, [isRunning, time, runId, cues, loopMs]);

  const replay = useCallback(() => {
    setTime(0);
    setIsStill(false);
    setRunId((id) => id + 1);
  }, []);

  return {
    setStageElement,
    time,
    // Lets a still drop its entrance animations, which would start from an invisible keyframe
    isStill,
    runId,
    replay,
    canReplay: !prefersReducedMotion,
    motionState: isRunning ? "running" : "paused",
  };
}
