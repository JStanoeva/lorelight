const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same shape as the database check (^https?://\S+$), plus a real URL parse.
const HTTP_URL_PATTERN = /^https?:\/\/\S+$/i;

// The same limit as the database check constraints on image, cover and avatar links
export const LINK_MAX = 2048;

// Like the database's char_length(): an emoji counts as one (.length counts some as two).
export function countCharacters(value: string) {
  return Array.from(value).length;
}

export function isEmail(value: string) {
  return EMAIL_PATTERN.test(value);
}

export function isHttpUrl(value: string) {
  if (!HTTP_URL_PATTERN.test(value)) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// For the optional picture links: an empty field is fine
export function getLinkError(link: string) {
  if (link && !isHttpUrl(link)) {
    return "Enter a full link that starts with http:// or https://.";
  }
  if (countCharacters(link) > LINK_MAX) {
    return "The link can be at most 2,048 characters.";
  }
  return "";
}
