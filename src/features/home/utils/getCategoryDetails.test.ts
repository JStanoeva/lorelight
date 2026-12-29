import { describe, expect, it } from "vitest";
import { LORE_CATEGORIES } from "../../lore/constants/categories.ts";
import { DEFAULT_CATEGORY_DETAILS } from "../constants/categoryDetails.ts";
import { getCategoryDetails } from "./getCategoryDetails.ts";

describe("getCategoryDetails", () => {
  it("returns a category's own description and examples", () => {
    const details = getCategoryDetails("fauna");

    expect(details.description).toBe(
      "Beasts, spirits and beings that walk, swim or fly through your world.",
    );
    expect(details.examples).toContain("a river spirit owed a favor");
  });

  it("has its own copy for each of the 14 categories", () => {
    const withoutOwnCopy = LORE_CATEGORIES.filter(
      (category) => getCategoryDetails(category.value) === DEFAULT_CATEGORY_DETAILS,
    );

    expect(LORE_CATEGORIES.length).toBe(14);
    expect(withoutOwnCopy).toEqual([]);
  });

  it("uses the generic copy for a category without its own, such as one added later", () => {
    expect(getCategoryDetails("weather")).toBe(DEFAULT_CATEGORY_DETAILS);
    expect(getCategoryDetails("")).toBe(DEFAULT_CATEGORY_DETAILS);
  });
});
