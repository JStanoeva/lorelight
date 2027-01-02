import type { Tables } from "../../../lib/database.types.ts";
import type { FormErrors } from "../../../shared/hooks/useFormErrors.ts";
import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import { countCharacters, getLinkError } from "../../../shared/utils/validators.ts";
import { STAR_COLORS } from "../constants/starColors.ts";
import { getStarColor } from "./getStarColor.ts";

export interface ProfileValues {
  avatar_url: string;
  display_name: string;
  bio: string;
  star_color: string;
}

export type ProfilePayload = Pick<Tables<"profiles">, "display_name" | "bio" | "avatar_url" | "star_color">;

// The same limits as the database check constraints
export const DISPLAY_NAME_MAX = 50;
export const BIO_MAX = 500;

export function validateProfile(values: ProfileValues) {
  const errors: FormErrors<ProfileValues> = {};

  if (isBlank(values.display_name)) {
    errors.display_name = "Enter a display name.";
  } else if (countCharacters(cleanText(values.display_name)) > DISPLAY_NAME_MAX) {
    errors.display_name = `The display name can be at most ${DISPLAY_NAME_MAX} characters.`;
  }

  if (countCharacters(cleanText(values.bio)) > BIO_MAX) {
    errors.bio = `The bio can be at most ${BIO_MAX} characters.`;
  }

  const avatarError = getLinkError(values.avatar_url.trim());
  if (avatarError) {
    errors.avatar_url = avatarError;
  }

  if (!STAR_COLORS.some((color) => color.value === values.star_color)) {
    errors.star_color = "Choose one of the star colours.";
  }

  return errors;
}

// null (never "") for empty optional fields, because the database rejects "" as an avatar link
export function toProfilePayload(values: ProfileValues): ProfilePayload {
  return {
    display_name: cleanText(values.display_name),
    bio: cleanText(values.bio) || null,
    avatar_url: values.avatar_url.trim() || null,
    star_color: values.star_color,
  };
}

// Only what's different, so nothing changed elsewhere in the meantime is written over. Both as
// they'd be saved: a space at the end that's in the database already is no change.
export function getProfileChanges(values: ProfileValues, profile: ProfilePayload): Partial<ProfilePayload> {
  const payload = toProfilePayload(values);
  const saved = toProfilePayload(toProfileFormValues(profile));
  const columns = Object.keys(payload) as (keyof ProfilePayload)[];
  const changed = columns.filter((column) => payload[column] !== saved[column]);
  return Object.fromEntries(changed.map((column) => [column, payload[column]]));
}

// The same without what can't be saved as it is, like a name that's too long
export function getSaveableChanges(values: ProfileValues, profile: ProfilePayload): Partial<ProfilePayload> {
  const errors = validateProfile(values);
  const changes = Object.entries(getProfileChanges(values, profile));
  return Object.fromEntries(changes.filter(([column]) => !errors[column as keyof ProfileValues]));
}

// null becomes "", since controlled inputs need strings
export function toProfileFormValues(profile: ProfilePayload): ProfileValues {
  return {
    avatar_url: profile.avatar_url ?? "",
    display_name: profile.display_name,
    bio: profile.bio ?? "",
    star_color: getStarColor(profile.star_color).value,
  };
}
