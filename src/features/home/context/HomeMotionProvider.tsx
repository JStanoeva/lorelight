import type { ReactNode } from "react";
import { usePrefersReducedMotion } from "../../../shared/hooks/usePrefersReducedMotion.ts";
import { HomeMotionContext } from "./HomeMotionContext.ts";

export default function HomeMotionProvider({ children }: { children: ReactNode }) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const value = {
    prefersReducedMotion,
    isMotionAllowed: !prefersReducedMotion,
  };

  return <HomeMotionContext value={value}>{children}</HomeMotionContext>;
}
