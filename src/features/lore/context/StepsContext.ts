import { createContext } from "react";
import type { StepType } from "../utils/fieldHistory.ts";

// Whether there's a step to take back or to make again
interface Steps {
  canUndo: boolean;
  canRedo: boolean;
  onPress: (type: StepType) => void;
}

export const StepsContext = createContext<Steps>({ canUndo: false, canRedo: false, onPress: () => {} });
