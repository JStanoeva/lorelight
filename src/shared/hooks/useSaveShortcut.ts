import { useEffect } from "react";
import type { RefObject } from "react";

// Ctrl+S, or ⌘S on a Mac, does what the form's Save button does. An open dialog comes first.
export function useSaveShortcut(formRef: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isShortcut = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
      if (!isShortcut || event.key.toLowerCase() !== "s") {
        return;
      }

      event.preventDefault();
      if (!event.repeat && !document.querySelector("dialog[open]")) {
        formRef.current?.requestSubmit();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [formRef]);
}
