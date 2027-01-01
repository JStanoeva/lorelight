import { useCallback, useEffect, useState } from "react";

type LoreEditor = typeof import("../components/editor/LoreEditor.tsx").default;

// Then the next page has it from the start
let loadedEditor: LoreEditor | null = null;

// The editor is a download of its own, so readers never wait for it. React.lazy would show the
// crash page when it can't be loaded; this can try again.
export function useLoreEditor(isNeeded: boolean) {
  const [result, setResult] = useState({ attempt: 0, editor: loadedEditor });
  const [attempt, setAttempt] = useState(1);

  useEffect(() => {
    if (!isNeeded) {
      return;
    }

    let isStale = false;

    import("../components/editor/LoreEditor.tsx").then(
      (module) => {
        loadedEditor = module.default;
        if (!isStale) setResult({ attempt, editor: module.default });
      },
      () => {
        if (!isStale) setResult({ attempt, editor: null });
      },
    );

    return () => {
      isStale = true;
    };
  }, [isNeeded, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return {
    LoreEditor: result.editor,
    hasFailed: result.attempt === attempt && result.editor === null,
    retry,
  };
}
