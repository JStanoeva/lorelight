import { useCallback, useState } from "react";
import { useLocation } from "react-router";

// A menu that also closes on every page change, the browser's Back button included
export function useMenu() {
  const { key } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [pageKey, setPageKey] = useState(key);

  // Setting state while rendering is React's own way to reset it when a value changes. Unlike an
  // effect, it never shows the open menu on the new page first.
  if (pageKey !== key) {
    setPageKey(key);
    setIsOpen(false);
  }

  const toggle = useCallback(() => setIsOpen((wasOpen) => !wasOpen), []);
  const close = useCallback(() => setIsOpen(false), []);

  return { isOpen, toggle, close };
}
