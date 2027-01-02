import { useSyncExternalStore } from "react";

export type ColorMode = "day" | "night";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function getColorMode(): ColorMode {
  return document.documentElement.dataset.theme === "dark" ? "night" : "day";
}

// For the pictures that exist twice. Colours follow the theme by themselves, in index.css.
export function useColorMode() {
  return useSyncExternalStore(subscribe, getColorMode);
}
