// A title of only zero-width spaces would leave a link nobody can see
const VISIBLE_CHARACTER = /(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{N}\p{P}\p{S}]/u;

// What gets saved. NFC joins a letter and an accent typed separately, the form the search uses.
export function cleanText(text: string) {
  return text.trim().normalize("NFC");
}

export function isBlank(text: string) {
  return !VISIBLE_CHARACTER.test(text);
}
