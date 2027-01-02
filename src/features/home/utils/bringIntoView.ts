// Scrolls only when the reader would otherwise miss the entry they've just opened: when its title
// is below the window, or when a link in the text led to an entry that isn't all there
export function bringIntoView(entry: HTMLElement, title: HTMLElement, isFollowing: boolean) {
  const { top, bottom, height } = entry.getBoundingClientRect();
  const isTitleHidden = title.getBoundingClientRect().bottom > window.innerHeight - 12;
  const isCut = isFollowing && (bottom > window.innerHeight + 8 || top < 0);

  if (isTitleHidden || isCut) {
    const fits = height < window.innerHeight - 32;
    (fits ? entry : title).scrollIntoView({ block: "center" });
  }
}
