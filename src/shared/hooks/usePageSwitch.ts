import { useCallback, useState } from "react";
import { useLocation } from "react-router";

// On only on the page where it was switched on, so a followed link ends it. Reset during render
// (no effect needed), so coming back to that page doesn't switch it on again.
export function usePageSwitch() {
  const { pathname } = useLocation();
  const [onPath, setOnPath] = useState<string | null>(null);
  if (onPath !== null && onPath !== pathname) {
    setOnPath(null);
  }

  const setIsOn = useCallback((isOn: boolean) => setOnPath(isOn ? pathname : null), [pathname]);

  return [onPath === pathname, setIsOn] as const;
}
