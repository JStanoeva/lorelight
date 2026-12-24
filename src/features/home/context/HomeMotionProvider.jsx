import { usePrefersReducedMotion } from "../../../shared/hooks/usePrefersReducedMotion.ts";
import { HomeMotionContext } from "./HomeMotionContext.js";

export default function HomeMotionProvider({ children }) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const value = {
    prefersReducedMotion,
    isMotionAllowed: !prefersReducedMotion,
  };

  return <HomeMotionContext value={value}>{children}</HomeMotionContext>;
}
