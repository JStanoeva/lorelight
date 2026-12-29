import type { KeyboardEvent } from "react";

// While an input method puts letters together, Enter belongs to it. Safari reports the Enter that
// ends this as an ordinary one, and only its old key code tells it apart.
export function isComposing(event: KeyboardEvent) {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}
