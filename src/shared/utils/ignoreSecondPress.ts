// A menu that closes with the first press of a double click lets the second one land on what stood
// under it. Called with the first press, this keeps the second one away.
export function ignoreSecondPress() {
  const presses = new AbortController();

  function handlePress(event: MouseEvent) {
    if (event.detail < 2) {
      presses.abort();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  for (const name of ["mousedown", "click", "dblclick"] as const) {
    document.addEventListener(name, handlePress, { capture: true, signal: presses.signal });
  }
}
