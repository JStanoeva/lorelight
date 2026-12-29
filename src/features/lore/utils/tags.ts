import { countCharacters } from "../../../shared/utils/validators.ts";

// The database checks the same limits (tags_are_valid in 001_tables.sql).
export const TAGS_MAX = 10;
export const TAG_LENGTH_MAX = 30;

// The commas of Latin, Chinese, Japanese and Arabic keyboards
const COMMAS = /[,，、،]/;

// Letters and numbers of any alphabet, spaces and hyphens. Accent marks (Devanagari, Thai and
// Arabic need them) and apostrophes are allowed only right after a letter or number; a middle dot
// or a joiner only inside a word (ドラゴン・ロード).
const ALLOWED_CHARACTERS = /^(?:[\p{L}\p{N}]\p{M}*(?:'|[·・\u200C\u200D](?=[\p{L}\p{N}]))?|[ -])+$/u;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

// Zero-width spaces, variation selectors and fillers would make invisible variants of a tag. Only
// the two joiners stay, between letters of scripts that need them, such as Persian and Hindi.
const INVISIBLE_CHARACTERS =
  /(?![\u200C\u200D])\p{Default_Ignorable_Code_Point}|(?<![\p{L}\p{M}])[\u200C\u200D]|(?<=[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]\p{M}*)[\u200C\u200D]|[\u200C\u200D](?!\p{L})/gu;

const QUOTED_TAG_MAX = 24;

// NFC joins an "e" typed with a separate accent into one "é", so both spellings become one tag.
// Every check runs on this normalized tag, the exact text the database receives.
function normalizeTag(piece: string) {
  return piece
    .replace(INVISIBLE_CHARACTERS, "")
    .replaceAll("’", "'")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .normalize("NFC");
}

export function parseTags(text: string) {
  const tags = text.split(COMMAS).map(normalizeTag).filter((tag) => tag !== "");
  return [...new Set(tags)];
}

export function formatTags(tags: string[] | null) {
  return (tags ?? []).join(", ");
}

function isTagTooLong(tag: string) {
  return countCharacters(tag) > TAG_LENGTH_MAX;
}

// Array.from splits by characters, like countCharacters, so an emoji is never cut in half
function quoteTag(tag: string) {
  const characters = Array.from(tag);
  const shown =
    characters.length > QUOTED_TAG_MAX ? `${characters.slice(0, QUOTED_TAG_MAX - 1).join("")}…` : tag;
  return `"${shown}"`;
}

function getTagProblem(tag: string, position: number) {
  if (!ALLOWED_CHARACTERS.test(tag)) {
    return "letters, numbers, spaces, hyphens and apostrophes only";
  }
  if (!LETTER_OR_NUMBER.test(tag)) {
    return "needs a letter or number";
  }
  if (isTagTooLong(tag)) {
    return `${countCharacters(tag)} / ${TAG_LENGTH_MAX} characters`;
  }
  if (position >= TAGS_MAX) {
    return `over the ${TAGS_MAX}-tag limit`;
  }
  return null;
}

export function describeTags(text: string) {
  const items = parseTags(text).map((tag, index) => ({ tag, problem: getTagProblem(tag, index) }));
  return { items, count: items.length };
}

export function getTagsError(text: string) {
  const tags = parseTags(text);

  for (const tag of tags) {
    if (!ALLOWED_CHARACTERS.test(tag)) {
      return `Tags can only contain letters, numbers, spaces, hyphens and apostrophes: ${quoteTag(tag)}.`;
    }
    if (!LETTER_OR_NUMBER.test(tag)) {
      return `Each tag needs at least one letter or number: ${quoteTag(tag)}.`;
    }
    if (isTagTooLong(tag)) {
      return `Each tag can be at most ${TAG_LENGTH_MAX} characters: ${quoteTag(tag)} is too long.`;
    }
  }

  if (tags.length > TAGS_MAX) {
    return `Use at most ${TAGS_MAX} tags (you have ${tags.length}).`;
  }

  return "";
}
