import type { Tables } from "../../../lib/database.types.ts";
import type { FormErrors } from "../../../shared/hooks/useFormErrors.ts";
import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import { countCharacters, getLinkError } from "../../../shared/utils/validators.ts";
import { PROJECT_GENRES } from "../constants/genres.ts";
import { PROJECT_FORMATS } from "../constants/projectFormats.ts";

// What's written on the project's page. Who can read it isn't here, so it's never saved by itself.
export interface ProjectValues {
  title: string;
  description: string;
  cover_url: string;
  cover_art: string;
  format: string;
  genre: string;
}

// The columns users are allowed to update
export type ProjectPayload = Pick<
  Tables<"projects">,
  "title" | "description" | "cover_url" | "cover_art" | "format" | "genre" | "is_public"
>;
export type ProjectWords = Omit<ProjectPayload, "is_public">;

// The same limits as the database check constraints
export const PROJECT_TITLE_MAX = 80;
export const PROJECT_DESCRIPTION_MAX = 1000;

// New project saves these at once, and the writer changes them on the project's own page
export const NEW_PROJECT_VALUES: ProjectValues = {
  title: "New Project",
  description: "",
  cover_url: "",
  cover_art: "",
  format: "novel",
  genre: "",
};

export function getProjectTitleError(title: string) {
  if (isBlank(title)) {
    return "Enter a title for your project.";
  }
  if (countCharacters(cleanText(title)) > PROJECT_TITLE_MAX) {
    return `The title can be at most ${PROJECT_TITLE_MAX} characters.`;
  }
  return "";
}

export function validateProject(values: ProjectValues) {
  const errors: FormErrors<ProjectValues> = {};

  const titleError = getProjectTitleError(values.title);
  if (titleError) {
    errors.title = titleError;
  }

  if (countCharacters(cleanText(values.description)) > PROJECT_DESCRIPTION_MAX) {
    errors.description = "The description can be at most 1,000 characters.";
  }

  const coverError = getLinkError(values.cover_url.trim());
  if (coverError) {
    errors.cover_url = coverError;
  }

  if (!PROJECT_FORMATS.some((format) => format.value === values.format)) {
    errors.format = "Choose a format.";
  }

  // "" means "No genre"; anything else must be one of the listed genres
  if (values.genre && !PROJECT_GENRES.some((genre) => genre.value === values.genre)) {
    errors.genre = "Choose a genre from the list.";
  }

  return errors;
}

// Empty optional fields become null: the database rejects "" as a cover or genre
export function toProjectPayload(values: ProjectValues): ProjectWords {
  return {
    title: cleanText(values.title),
    description: cleanText(values.description) || null,
    cover_url: values.cover_url.trim() || null,
    cover_art: values.cover_art || null,
    format: values.format,
    genre: values.genre || null,
  };
}

// Only what's different, so nothing changed elsewhere in the meantime is written over. Both as
// they'd be saved: a space at the end that's in the database already is no change.
export function getProjectChanges(values: ProjectValues, project: ProjectWords): Partial<ProjectWords> {
  const payload = toProjectPayload(values);
  const saved = toProjectPayload(toProjectFormValues(project));
  const columns = Object.keys(payload) as (keyof ProjectWords)[];
  const changed = columns.filter((column) => payload[column] !== saved[column]);
  return Object.fromEntries(changed.map((column) => [column, payload[column]]));
}

// The same without what can't be saved as it is, like a title that's too long
export function getSaveableChanges(values: ProjectValues, project: ProjectWords): Partial<ProjectWords> {
  const errors = validateProject(values);
  const changes = Object.entries(getProjectChanges(values, project));
  return Object.fromEntries(changes.filter(([column]) => !errors[column as keyof ProjectValues]));
}

// null becomes "", since controlled inputs need strings
export function toProjectFormValues(project: ProjectWords): ProjectValues {
  return {
    title: project.title,
    description: project.description ?? "",
    cover_url: project.cover_url ?? "",
    cover_art: project.cover_art ?? "",
    format: project.format,
    genre: project.genre ?? "",
  };
}
