import type { Box, RowBox } from "./fieldDrop.ts";

export function measureBox(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

// As in lore-body.css, in rem: up to this width fields stand below each other
const STACKED_WIDTH = 34.375;

export function hasStackedFields(list: HTMLElement) {
  return measureBox(list).width <= STACKED_WIDTH * parseFloat(getComputedStyle(document.documentElement).fontSize);
}

// Where the rows of the editor stand on the page
export function measureRows(list: HTMLElement): RowBox[] {
  const page = measureBox(list);

  return [...list.querySelectorAll<HTMLElement>(".lore-row")].map((row) => {
    const box = measureBox(row);
    const isBesideText = row.dataset.flow?.startsWith("beside") && getComputedStyle(row).float !== "none";
    const isLeft = box.left - page.left < page.left + page.width - (box.left + box.width);

    return {
      box,
      isText: row.classList.contains("is-text"),
      side: isBesideText ? (isLeft ? "left" : "right") : undefined,
      fields: [...row.querySelectorAll<HTMLElement>(".field-editor")].map((field) => ({
        id: field.dataset.id ?? "",
        box: measureBox(field),
      })),
    };
  });
}
