import { useState } from "react";

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Remembers on this device how a page is shown, like "grid" or "list". The first choice is the
// one a new visitor gets.
export function useViewChoice<Choice extends string>(name: string, choices: readonly [Choice, ...Choice[]]) {
  const key = `lorelight-${name}`;
  const [saved, setSaved] = useState(() => ({ key, value: read(key) }));

  // The name can change, for example with the project: then that one's choice is read, during render
  if (saved.key !== key) {
    setSaved({ key, value: read(key) });
  }

  const choice = choices.find((item) => item === saved.value) ?? choices[0];

  function choose(next: Choice) {
    setSaved({ key, value: next });

    try {
      localStorage.setItem(key, next);
    } catch {
      // Storage can be blocked or full: the choice then lasts until the page is closed
    }
  }

  return [choice, choose] as const;
}
