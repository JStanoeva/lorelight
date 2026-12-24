import { CATEGORY_DETAILS, DEFAULT_CATEGORY_DETAILS } from "../constants/categoryDetails.ts";

export function getCategoryDetails(value: string) {
  return CATEGORY_DETAILS[value] ?? DEFAULT_CATEGORY_DETAILS;
}
