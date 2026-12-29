const WORDS_PER_MINUTE = 220;

// The Segmenter also finds the words in Chinese, Japanese and Thai, which don't use spaces
const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });

export function countWords(text: string) {
  let count = 0;
  for (const { isWordLike } of segmenter.segment(text)) {
    if (isWordLike) count += 1;
  }
  return count;
}

// 0 only when there's nothing to read
export function getReadingMinutes(text: string) {
  return Math.ceil(countWords(text) / WORDS_PER_MINUTE);
}
