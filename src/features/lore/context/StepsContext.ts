import { createContext } from "react";
import type { Steps } from "../../../shared/components/StepButtons.tsx";

// For the toolbar above selected words, deep inside a text
export const StepsContext = createContext<Steps>({ canUndo: false, canRedo: false, onPress: () => {} });
