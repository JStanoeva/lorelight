import { describe, expect, it } from "vitest";
import { describeAccount } from "./describeAccount.ts";

describe("describeAccount", () => {
  it("counts the projects and all their lore", () => {
    expect(describeAccount([{ lore_count: 1 }])).toBe(
      "your profile, 1 project and 1 lore entry, including private work",
    );
    expect(describeAccount([{ lore_count: 23 }, { lore_count: 0 }])).toBe(
      "your profile, 2 projects and 23 lore entries, including private work",
    );
  });

  it("names only the profile when there's nothing else", () => {
    expect(describeAccount([])).toBe("your profile");
  });

  it("gives no numbers when they aren't known", () => {
    expect(describeAccount(null)).toBe("your profile, projects and lore entries, including private work");
  });
});
