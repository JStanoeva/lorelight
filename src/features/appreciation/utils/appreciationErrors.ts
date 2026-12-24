import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import type { ErrorLike } from "../../../shared/utils/getErrorMessage.ts";

const NOT_PUBLIC_MESSAGE = "Only public lore can be appreciated. This entry may have just been made private or deleted.";

export function getAppreciationErrorMessage(error: unknown) {
  const saveError = error as ErrorLike | null | undefined;

  // RLS allows appreciating public lore only; other 42501s (e.g. ended sessions) stay generic
  if (saveError?.code === "42501" && saveError.message?.includes("row-level security")) {
    return NOT_PUBLIC_MESSAGE;
  }
  // 23503 (foreign key): the entry was deleted while the appreciation was being saved
  if (saveError?.code === "23503") {
    return NOT_PUBLIC_MESSAGE;
  }
  return getErrorMessage(error);
}
