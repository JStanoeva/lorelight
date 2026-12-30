import { describe, expect, it } from "vitest";
import { getLengthError, getLoreSaveErrorMessage, getLoreTitleError, isNewerVersionError, validateLore } from "./loreValidation.ts";
import { createField } from "./storedFields.ts";

const validValues = {
  title: "The Thirteenth Bell",
  project_id: "project-1",
  folder_id: "",
  category: "location",
  tagsText: "",
  image_url: "",
  hides_cover: false,
  is_public: false,
};

describe("validateLore", () => {
  it("lets a private entry stay without a title, but not a public one", () => {
    for (const title of ["", "   ", "\u200B"]) {
      expect(validateLore({ ...validValues, title })).toEqual({});
      expect(validateLore({ ...validValues, title, is_public: true }).title).toBe("A public entry needs a title.");
    }
  });

  it("accepts a title of 1 and of 100 characters and rejects 101", () => {
    expect(validateLore({ ...validValues, title: "龍", is_public: true })).toEqual({});
    expect(validateLore({ ...validValues, title: `  ${"a".repeat(100)}  ` })).toEqual({});
    expect(validateLore({ ...validValues, title: "a".repeat(101) }).title).toBe(
      "The title can be at most 100 characters.",
    );
  });

  it("accepts an http(s) image link in any letter case and rejects other links", () => {
    expect(validateLore({ ...validValues, image_url: " HTTP://EXAMPLE.COM/bell.png " })).toEqual({});
    expect(validateLore({ ...validValues, image_url: "javascript:alert(1)" }).image_url).toBe(
      "Enter a full link that starts with http:// or https://.",
    );
  });

  it("rejects an image link that is too long for the database", () => {
    const longLink = `https://example.com/${"a".repeat(2048)}`;
    expect(validateLore({ ...validValues, image_url: longLink }).image_url).toBe(
      "The link can be at most 2,048 characters.",
    );
  });

  it("checks the tags", () => {
    expect(validateLore({ ...validValues, tagsText: "bells, old bells" })).toEqual({});
    expect(validateLore({ ...validValues, tagsText: "#bells" }).tagsText).toContain("letters, numbers");
  });
});

describe("getLoreTitleError", () => {
  it("doesn't let a rename take the name away", () => {
    expect(getLoreTitleError(" ")).toBe("Enter a title for your lore entry.");
    expect(getLoreTitleError("The Old Bell")).toBe("");
  });
});

describe("getLengthError", () => {
  it("allows 50,000 characters in all fields together", () => {
    const makeRows = (count: number) => [[createField("quote", { value: "a".repeat(count) })]];

    expect(getLengthError(makeRows(50000))).toBe("");
    expect(getLengthError(makeRows(50001))).toBe("This entry is too long. It can have up to 50,000 characters.");
  });

  it("allows 300 rows", () => {
    const rows = Array.from({ length: 301 }, () => [createField("divider")]);
    expect(getLengthError(rows.slice(1))).toBe("");
    expect(getLengthError(rows)).toBe("This entry has too many fields. They can fill up to 300 rows.");
  });
});

describe("getLoreSaveErrorMessage", () => {
  it("explains a project or folder that was deleted in the meantime, and a text that is too long", () => {
    const projectGone = "The chosen project no longer exists. Choose another project and try again.";
    const projectError = { code: "23503", message: "violates foreign key lore_entries_project_id_fkey" };
    const folderError = { code: "23503", message: "violates foreign key lore_entries_folder_fkey" };
    const lengthError = { code: "23514", details: "lore_entries_description_length" };

    expect(getLoreSaveErrorMessage(projectError)).toBe(projectGone);
    expect(getLoreSaveErrorMessage({ code: "42501" })).toBe(projectGone);
    expect(getLoreSaveErrorMessage(folderError)).toBe(
      "The chosen folder no longer exists. Choose another one, or Unfiled.",
    );
    expect(getLoreSaveErrorMessage(lengthError)).toBe("This entry is too long. It can have up to 50,000 characters.");
    expect(getLoreSaveErrorMessage({ code: "23514", details: "lore_entries_body_shape" })).toContain("too large to save");
  });
});

describe("isNewerVersionError", () => {
  it("knows the database's code for it", () => {
    expect(isNewerVersionError({ code: "PT409" })).toBe(true);
    expect(isNewerVersionError({ code: "23514" })).toBe(false);
    expect(isNewerVersionError(null)).toBe(false);
  });
});
