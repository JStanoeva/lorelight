import { ALL_CATEGORIES, OTHER_CATEGORY } from "../constants/categories.ts";

export function getCategory(value: string) {
  return ALL_CATEGORIES.find((category) => category.value === value) ?? OTHER_CATEGORY;
}
