const DIGIT = /\p{Nd}/u;

// "٤٧٦" and "４７６" are "476" too. In every script the ten digits stand in a row, from zero to nine.
function getValue(digit: string) {
  let steps = 0;
  while (DIGIT.test(String.fromCodePoint(Number(digit.codePointAt(0)) - steps - 1))) {
    steps += 1;
  }
  return steps % 10;
}

// Everything that isn't a digit is left out
export function toPlainDigits(text: string) {
  return [...text].filter((character) => DIGIT.test(character)).map(getValue).join("");
}
