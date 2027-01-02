// The picture was painted with these "random" numbers, so the same start gives the same smoke and
// ripples every time.
export function createDice(start: number) {
  let state = start;

  function between(low: number, high: number) {
    state = (state * 16807) % 2147483647;
    return low + ((high - low) * state) / 2147483647;
  }

  function pick<Item>(items: Item[]) {
    return items[Math.floor(between(0, items.length))];
  }

  return { between, pick };
}
