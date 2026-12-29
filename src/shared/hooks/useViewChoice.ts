import { useState } from "react";

// Remembers on this device how a page is shown, like "grid" or "list". The first choice is the
// one a new visitor gets.
export function useViewChoice<Choice extends string>(name: string, choices: readonly [Choice, ...Choice[]]) {
  const key = `lorelight-${name}`;

  const [choice, setChoice] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return choices.find((item) => item === saved) ?? choices[0];
    } catch {
      return choices[0];
    }
  });

  function choose(next: Choice) {
    setChoice(next);

    try {
      localStorage.setItem(key, next);
    } catch {
      // Storage can be blocked or full: the choice then lasts until the page is closed
    }
  }

  return [choice, choose] as const;
}
