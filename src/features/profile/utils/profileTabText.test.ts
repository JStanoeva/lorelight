import { describe, expect, it } from "vitest";
import { getAllPageFallbackTitle, getAllPageTitle } from "./profileTabText.ts";
import { getProfileTab } from "./getProfileTab.ts";

describe("getAllPageTitle", () => {
  it("names the creator", () => {
    expect(getAllPageTitle(getProfileTab("projects"), "Mira")).toBe("All projects by Mira");
  });
});

describe("getAllPageFallbackTitle", () => {
  it("says what the page lists when the creator's name isn't known", () => {
    expect(getAllPageFallbackTitle(getProfileTab("projects"))).toBe("All projects");
    expect(getAllPageFallbackTitle(getProfileTab("lore"))).toBe("All lore entries");
    expect(getAllPageFallbackTitle(getProfileTab("constellation"))).toBe("All saved entries");
    expect(getAllPageFallbackTitle(getProfileTab("appreciated"))).toBe("All appreciated entries");
  });
});
