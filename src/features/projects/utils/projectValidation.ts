import type { Tables } from "../../../lib/database.types.ts";
import type { FormErrors } from "../../../shared/hooks/useForm.ts";
import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import { countCharacters, getLinkError } from "../../../shared/utils/validators.ts";
import { PROJECT_GENRES } from "../constants/genres.ts";
import { PROJECT_FORMATS } from "../constants/projectFormats.ts";

export interface ProjectValues {
  title: string;
  description: string;
  cover_url: string;
  cover_art: string;
  format: string;
  genre: string;
  is_public: boolean;
}

// The columns users are allowed to update
export type ProjectPayload = Pick<
  Tables<"projects">,
  "title" | "description" | "cover_url" | "cover_art" | "format" | "genre" | "is_public"
>;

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
  is_public: false,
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
export function toProjectPayload(values: ProjectValues): ProjectPayload {
  return {
    title: cleanText(values.title),
    description: cleanText(values.description) || null,
    cover_url: values.cover_url.trim() || null,
    cover_art: values.cover_art || null,
    format: values.format,
    genre: values.genre || null,
    is_public: values.is_public,
  };
}

// Only what's different, so nothing changed elsewhere in the meantime is written over
export function getProjectChanges(values: ProjectValues, project: ProjectPayload): Partial<ProjectPayload> {
  const payload = toProjectPayload(values);
  const columns = Object.keys(payload) as (keyof ProjectPayload)[];
  const changed = columns.filter((column) => payload[column] !== project[column]);
  return Object.fromEntries(changed.map((column) => [column, payload[column]]));
}

// null becomes "", since controlled inputs need strings
export function toProjectFormValues(project: ProjectPayload): ProjectValues {
  return {
    title: project.title,
    description: project.description ?? "",
    cover_url: project.cover_url ?? "",
    cover_art: project.cover_art ?? "",
    format: project.format,
    genre: project.genre ?? "",
    is_public: project.is_public,
  };
}
