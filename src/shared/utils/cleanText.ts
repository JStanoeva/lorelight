// A title of only zero-width spaces would leave a link nobody can see. Co: letters from the fonts of
// invented scripts.
const VISIBLE_CHARACTER = /(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{N}\p{P}\p{S}\p{Co}]/u;

// NFC joins a letter and an accent typed separately, the form the search uses. The database
// refuses a NUL character and half an emoji.
export function toStorableText(text: string) {
  return text.replace(/[\0\p{Surrogate}]/gu, "").normalize("NFC");
}

// What gets saved
export function cleanText(text: string) {
  return toStorableText(text).trim();
}

export function isBlank(text: string) {
  return !VISIBLE_CHARACTER.test(text);
}
