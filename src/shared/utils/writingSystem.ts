const LETTER = /\p{L}/gu;
const RIGHT_TO_LEFT_LETTER =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/gu;
const EAST_ASIAN_LETTER =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Bopomofo}]/gu;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const HANGUL = /\p{Script=Hangul}/u;

// Letters that join, or hang from one line: pulled apart, a word would break
const JOINED_LETTER =
  /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Nko}\p{Script=Adlam}\p{Script=Mongolian}\p{Script=Tibetan}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}]/u;

// Latin, Greek and Cyrillic: the only scripts that the tight titles are made for, and with capitals
const STARTS_WITH_EUROPEAN_LETTER = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u;
const OTHER_LETTER = /[^\P{L}\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}]/u;

export interface TextAttributes {
  dir?: "ltr" | "rtl";
  lang?: "ja" | "ko";
  "data-script"?: "other";
}

function isMostly(text: string, letterPattern: RegExp) {
  const letters = text.match(LETTER)?.length ?? 0;
  const matches = text.match(letterPattern)?.length ?? 0;
  return matches > letters / 2;
}

// Chinese and Japanese share characters but draw them differently. Only kana prove Japanese, so a
// text without them gets no language at all.
function getLanguage(text: string) {
  if (!isMostly(text, EAST_ASIAN_LETTER)) return undefined;
  if (KANA.test(text)) return "ja";
  if (HANGUL.test(text)) return "ko";
  return undefined;
}

// Spread onto the element that shows or edits a writer's words: <h1 {...getTextAttributes(title)}>.
// Most letters decide the direction, so Arabic lore that begins with an English name stays Arabic.
export function getTextAttributes(text: string): TextAttributes {
  if (!/\p{L}/u.test(text)) {
    return {};
  }

  return {
    dir: isMostly(text, RIGHT_TO_LEFT_LETTER) ? "rtl" : "ltr",
    lang: getLanguage(text),
    "data-script": OTHER_LETTER.test(text) ? "other" : undefined,
  };
}

export function hasJoinedLetters(text: string) {
  return JOINED_LETTER.test(text);
}

export function startsWithEuropeanLetter(text: string) {
  return STARTS_WITH_EUROPEAN_LETTER.test(text);
}

// The Segmenter keeps an emoji or a letter with its marks in one piece; charAt(0) cuts them in half
export function getFirstLetter(name: string) {
  const [first] = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(name.trim());
  const letter = first?.segment ?? "";
  return startsWithEuropeanLetter(letter) ? letter.toUpperCase() : letter;
}
