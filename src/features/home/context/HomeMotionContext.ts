import { createContext } from "react";

interface HomeMotionContextValue {
  prefersReducedMotion: boolean;
  isMotionAllowed: boolean;
}

// null means "no HomeMotionProvider above": useHomeMotion throws then
export const HomeMotionContext = createContext<HomeMotionContextValue | null>(null);
