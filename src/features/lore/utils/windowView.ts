// The part of the window that isn't covered by the row with Save or a phone's keyboard
export function measureWindow() {
  const { offsetTop = 0, height = window.innerHeight } = window.visualViewport ?? {};
  const covered = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  return {
    top: Math.max(offsetTop, covered),
    bottom: offsetTop + height,
    left: 0,
    right: document.documentElement.clientWidth,
  };
}

// Places something now, and again whenever the page, a table or the window has moved. Gives what
// ends it.
export function followWindow(place: () => void) {
  place();

  const views = [window, window.visualViewport].filter((view) => view !== null);
  const names = ["scroll", "resize"];
  views.forEach((view) => names.forEach((name) => view.addEventListener(name, place, true)));
  return () => views.forEach((view) => names.forEach((name) => view.removeEventListener(name, place, true)));
}
