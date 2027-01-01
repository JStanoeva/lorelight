import { describe, expect, it } from "vitest";
import {
  getProjectChanges,
  getSaveableChanges,
  NEW_PROJECT_VALUES,
  toProjectFormValues,
  toProjectPayload,
  validateProject,
} from "./projectValidation.ts";

const validProject = { ...NEW_PROJECT_VALUES, title: "The Luminous Divide" };

describe("validateProject", () => {
  it("accepts a complete project without errors", () => {
    expect(validateProject(validProject)).toEqual({});
  });

  it("asks for a title when it is empty or only spaces", () => {
    expect(validateProject({ ...validProject, title: "" })).toEqual({
      title: "Enter a title for your project.",
    });
    expect(validateProject({ ...validProject, title: "   " })).toEqual({
      title: "Enter a title for your project.",
    });
  });

  it("accepts a title of one character", () => {
    expect(validateProject({ ...validProject, title: "Q" })).toEqual({});
  });

  it("accepts a title of exactly 80 characters and rejects 81", () => {
    expect(validateProject({ ...validProject, title: "a".repeat(80) })).toEqual({});
    expect(validateProject({ ...validProject, title: "a".repeat(81) })).toEqual({
      title: "The title can be at most 80 characters.",
    });
  });

  it("accepts a description of exactly 1,000 characters and rejects 1,001", () => {
    expect(validateProject({ ...validProject, description: "a".repeat(1000) })).toEqual({});
    expect(validateProject({ ...validProject, description: "a".repeat(1001) })).toEqual({
      description: "The description can be at most 1,000 characters.",
    });
  });

  it("accepts only an empty cover link or a full http(s) link", () => {
    const linkError = { cover_url: "Enter a full link that starts with http:// or https://." };

    expect(validateProject({ ...validProject, cover_url: "   " })).toEqual({});
    expect(validateProject({ ...validProject, cover_url: "https://example.com/cover.png" })).toEqual({});
    expect(validateProject({ ...validProject, cover_url: "example.com/cover.png" })).toEqual(linkError);
    expect(validateProject({ ...validProject, cover_url: "javascript:alert(1)" })).toEqual(linkError);
  });

  it("rejects a cover link that is too long for the database", () => {
    expect(validateProject({ ...validProject, cover_url: `https://example.com/${"a".repeat(2048)}` })).toEqual({
      cover_url: "The link can be at most 2,048 characters.",
    });
  });

  it("requires a format from the list", () => {
    expect(validateProject({ ...validProject, format: "" })).toEqual({ format: "Choose a format." });
    expect(validateProject({ ...validProject, format: "board_game" })).toEqual({
      format: "Choose a format.",
    });
  });

  it("allows no genre or a listed genre, and rejects others", () => {
    expect(validateProject({ ...validProject, genre: "fantasy" })).toEqual({});
    expect(validateProject({ ...validProject, genre: "elves" })).toEqual({
      genre: "Choose a genre from the list.",
    });
  });
});

describe("toProjectPayload", () => {
  it("trims the text and saves empty optional fields as null", () => {
    const values = {
      title: "  The Luminous Divide  ",
      description: "   ",
      cover_url: "  https://example.com/cover.png  ",
      cover_art: "",
      format: "novel",
      genre: "",
    };

    expect(toProjectPayload(values)).toEqual({
      title: "The Luminous Divide",
      description: null,
      cover_url: "https://example.com/cover.png",
      cover_art: null,
      format: "novel",
      genre: null,
    });
  });
});

describe("toProjectFormValues", () => {
  it("turns empty database fields into empty text for the edit form", () => {
    const project = { ...validProject, description: null, cover_url: null, cover_art: null, genre: null };

    expect(toProjectFormValues(project)).toEqual(validProject);
  });
});

describe("getProjectChanges", () => {
  const savedProject = toProjectPayload(validProject);

  it("finds nothing when nothing was changed", () => {
    expect(getProjectChanges(validProject, savedProject)).toEqual({});
    expect(getProjectChanges({ ...validProject, title: " The Luminous Divide ", description: "  " }, savedProject)).toEqual({});
  });

  it("returns only the changed columns, as they are saved", () => {
    const values = { ...validProject, description: " Two suns. ", genre: "fantasy" };

    expect(getProjectChanges(values, savedProject)).toEqual({ description: "Two suns.", genre: "fantasy" });
  });

  it("empties a column whose field was cleared", () => {
    const project = { ...savedProject, genre: "fantasy", cover_url: "https://example.com/cover.png" };

    expect(getProjectChanges(validProject, project)).toEqual({ genre: null, cover_url: null });
  });

  it("leaves a space alone that's in the database already", () => {
    const project = { ...savedProject, description: "Two suns. " };
    expect(getProjectChanges(toProjectFormValues(project), project)).toEqual({});
  });
});

describe("getSaveableChanges", () => {
  it("holds back only what can't be saved as it is", () => {
    const savedProject = toProjectPayload(validProject);
    const values = { ...validProject, title: " ", description: "x".repeat(1001), genre: "fantasy" };
    expect(getSaveableChanges(values, savedProject)).toEqual({ genre: "fantasy" });
    expect(getSaveableChanges({ ...values, title: "New" }, savedProject)).toEqual({ title: "New", genre: "fantasy" });
  });
});

describe("NEW_PROJECT_VALUES", () => {
  it("can be saved as they are", () => {
    expect(validateProject(NEW_PROJECT_VALUES)).toEqual({});
    expect(toProjectPayload(NEW_PROJECT_VALUES)).toEqual({
      title: "New Project",
      description: null,
      cover_url: null,
      cover_art: null,
      format: "novel",
      genre: null,
    });
  });
});
