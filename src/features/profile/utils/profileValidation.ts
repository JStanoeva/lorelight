import type { Tables } from "../../../lib/database.types.ts";
import type { FormErrors } from "../../../shared/hooks/useForm.ts";
import { countCharacters, isHttpUrl } from "../../../shared/utils/validators.ts";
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

  const displayNameLength = countCharacters(values.display_name.trim());
  if (displayNameLength === 0) {
    errors.display_name = "Enter a display name.";
  } else if (displayNameLength > DISPLAY_NAME_MAX) {
    errors.display_name = `The display name can be at most ${DISPLAY_NAME_MAX} characters.`;
  }

  if (countCharacters(values.bio.trim()) > BIO_MAX) {
    errors.bio = `The bio can be at most ${BIO_MAX} characters.`;
  }

  const avatarUrl = values.avatar_url.trim();
  if (avatarUrl && !isHttpUrl(avatarUrl)) {
    errors.avatar_url = "Enter a full link that starts with http:// or https://.";
  }

  if (!STAR_COLORS.some((color) => color.value === values.star_color)) {
    errors.star_color = "Choose one of the star colours.";
  }

  return errors;
}

// null (never "") for empty optional fields, because the database rejects "" as an avatar link
export function toProfilePayload(values: ProfileValues): ProfilePayload {
  return {
    display_name: values.display_name.trim(),
    bio: values.bio.trim() || null,
    avatar_url: values.avatar_url.trim() || null,
    star_color: values.star_color,
  };
}

// The keys follow the fields' order on screen, so a failed submit focuses the first invalid field
// from the top
export function toProfileFormValues(profile: ProfilePayload): ProfileValues {
  return {
    avatar_url: profile.avatar_url ?? "",
    display_name: profile.display_name,
    bio: profile.bio ?? "",
    star_color: getStarColor(profile.star_color).value,
  };
}
