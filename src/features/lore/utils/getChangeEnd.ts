// Where the cursor goes when a line is changed from outside: behind the part that's different.
// [...]: whole letters, because an emoji counts as two in a string.
export function getChangeEnd(before: string, after: string) {
  const [old, letters] = [[...before], [...after]];
  const shorter = Math.min(old.length, letters.length);
  let start = 0;
  while (start < shorter && old[start] === letters[start]) start += 1;
  let same = 0;
  while (same < shorter - start && old.at(-1 - same) === letters.at(-1 - same)) same += 1;
  return letters.slice(0, letters.length - same).join("").length;
}
