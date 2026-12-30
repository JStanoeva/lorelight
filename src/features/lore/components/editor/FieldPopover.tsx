import type { ComponentProps, FocusEvent, KeyboardEvent, ToggleEvent } from "react";

interface FieldPopoverProps extends ComponentProps<"div"> {
  // Of the button it opens from
  anchorName: string;
  onClosed?: () => void;
}

// What the menus of the editor have in common. `popover` is the browser's own: it lies above
// everything, and Escape or a click elsewhere closes it.
export default function FieldPopover({ anchorName, className = "", onClosed, ...divProps }: FieldPopoverProps) {
  function handleToggle(event: ToggleEvent<HTMLDivElement>) {
    const menu = event.currentTarget;
    if (event.newState === "open") {
      // The page stays where it is, and a menu that scrolls begins at its top again
      menu.scrollTop = 0;
      const first = menu.querySelector<HTMLElement>("[tabindex='0']") ?? menu.querySelector<HTMLElement>("button, input");
      first?.focus({ preventScroll: true });
    } else {
      onClosed?.();
    }
  }

  // The key that opened the menu, still held down, would choose its first option
  function handleKeyDown(event: KeyboardEvent) {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
    }
  }

  // Left with Tab. A button that opened it closes it by itself.
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    const menu = event.currentTarget;
    const next = event.relatedTarget;
    const isOwnButton = next instanceof HTMLButtonElement && next.popoverTargetElement === menu;
    if (next && !menu.contains(next) && !isOwnButton) {
      menu.hidePopover();
    }
  }

  return (
    <div
      popover="auto"
      role="group"
      // A click between its buttons stays in it. Otherwise the field around it takes the focus, and
      // in Safari with every button too.
      tabIndex={-1}
      // Its own words are English, whatever the entry around it is written in
      dir="ltr"
      className={`field-menu ${className}`}
      style={{ positionAnchor: anchorName }}
      onToggle={handleToggle}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      {...divProps}
    />
  );
}
