const NETWORK_MESSAGE = "Can't reach the server. Check your connection and try again.";
const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

// A caught error can be anything: a JavaScript Error or a plain object from Supabase.
export interface ErrorLike {
  name?: string;
  message?: string;
  code?: string;
  details?: string;
}

// Postgres and PostgREST error codes returned by Supabase.
const MESSAGES_BY_CODE: Record<string, string | undefined> = {
  PGRST116: "We couldn't find that.",
  "22P02": "We couldn't find that.",
  "42501": "You don't have permission to do that.",
  "23514": "Some values aren't valid. Please check the form.",
  "23505": "That already exists.",
};

// Browsers word failed requests differently (Chrome, Firefox, Safari).
const NETWORK_ERROR_TEXTS = ["Failed to fetch", "NetworkError", "Load failed"];

function isNetworkError(error: ErrorLike) {
  if (error.name === "TypeError" || error.name === "AuthRetryableFetchError") {
    return true;
  }

  const message = String(error.message ?? "");
  return NETWORK_ERROR_TEXTS.some((text) => message.includes(text));
}

// The database has read the request and says no: values that don't fit, or something that's gone.
// Sending the same thing again wouldn't help.
export function isRefused(error: unknown) {
  return /^(22|23|42)/.test((error as ErrorLike | null | undefined)?.code ?? "");
}

export function getErrorMessage(error: unknown) {
  if (!error) {
    return FALLBACK_MESSAGE;
  }

  const knownError = error as ErrorLike;

  if (isNetworkError(knownError)) {
    return NETWORK_MESSAGE;
  }

  return MESSAGES_BY_CODE[knownError.code ?? ""] ?? FALLBACK_MESSAGE;
}
