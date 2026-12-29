const SAFE_PROTOCOLS = ["http:", "https:", "mailto:"];

// The browser itself takes the address apart, so tricks like "java\nscript:" don't get through
export function isSafeLink(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }

  try {
    return SAFE_PROTOCOLS.includes(new URL(value).protocol);
  } catch {
    return false;
  }
}
