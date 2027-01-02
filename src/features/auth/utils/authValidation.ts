import type { FormErrors } from "../../../shared/hooks/useFormErrors.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import type { ErrorLike } from "../../../shared/utils/getErrorMessage.ts";
import { countCharacters, isEmail } from "../../../shared/utils/validators.ts";

export type MatchState = "" | "match" | "mismatch";

interface LoginValues {
  email: string;
  password: string;
}

interface NewPasswordValues {
  password: string;
  repeatPassword: string;
}

interface RegisterValues extends LoginValues, NewPasswordValues {
  username: string;
}

interface DeletionValues {
  confirmation: string;
  password: string;
}

interface PasswordChangeValues extends NewPasswordValues {
  currentPassword: string;
}

interface AuthErrorLike extends ErrorLike {
  status?: number;
  reasons?: string[];
}

const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 30;
const PASSWORD_MIN_LENGTH = 8;
// Supabase's limit is 72 bytes; every allowed character (hasOnlyAllowedCharacters) is 1 byte,
// so 72 bytes = 72 characters.
const PASSWORD_MAX_LENGTH = 72;

// Joins words the way a sentence does: "a, b, and c"
const LIST_FORMAT = new Intl.ListFormat("en");

export const USERNAME_TAKEN_MESSAGE = "That username is already taken. Please choose another.";
const EMAIL_TAKEN_MESSAGE = "An account with this email already exists.";
export const PASSWORDS_DIFFER_MESSAGE = "The passwords don't match.";
const WRONG_PASSWORD_MESSAGE = "That isn't your current password.";
const SAME_PASSWORD_MESSAGE = "Choose a password that's different from your current one.";
export const NO_SESSION_MESSAGE =
  "Please confirm your email address (check your inbox), then log in.";

const USERNAME_PATTERN = /^[A-Za-z0-9]+$/;

// The exact set Supabase Auth's password policy counts as symbols (backslash and colon, no space)
const SPECIAL_CHARACTERS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";

function hasOnlyAllowedCharacters(password: string) {
  return Array.from(password).every(
    (character) => /[A-Za-z0-9]/.test(character) || SPECIAL_CHARACTERS.includes(character),
  );
}

export function getPasswordChecks(password: string) {
  return [
    {
      id: "length",
      label: `at least ${PASSWORD_MIN_LENGTH} characters`,
      // An emoji counts as one character (.length would say two)
      isMet: countCharacters(password) >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH,
    },
    { id: "uppercase", label: "an uppercase letter", isMet: /[A-Z]/.test(password) },
    { id: "lowercase", label: "a lowercase letter", isMet: /[a-z]/.test(password) },
    { id: "number", label: "a number", isMet: /[0-9]/.test(password) },
    {
      id: "special",
      label: "a symbol",
      isMet: Array.from(password).some((character) => SPECIAL_CHARACTERS.includes(character)),
    },
  ];
}

// The first thing that's still wrong with a password, or "". The form shows it as a hint while the
// writer types, and as the field's error.
function getPasswordProblem(password: string) {
  if (!hasOnlyAllowedCharacters(password)) {
    return "Use only Latin letters (A–Z), numbers and symbols, with no spaces.";
  }

  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Use at most ${PASSWORD_MAX_LENGTH} characters.`;
  }

  const missing = getPasswordChecks(password).filter((check) => !check.isMet);
  return missing.length > 0 ? `You need ${LIST_FORMAT.format(missing.map((check) => check.label))}.` : "";
}

export function getPasswordHint(password: string) {
  if (password === "") {
    return `${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters, A–Z, a–z, a number and a symbol. No spaces.`;
  }

  return getPasswordProblem(password) || "All five requirements met.";
}

// Stays quiet ("") while the repeat is still the start of the password: it's being typed.
export function getMatchState(password: string, repeatPassword: string): MatchState {
  if (repeatPassword === "") {
    return "";
  }

  if (repeatPassword === password) {
    return "match";
  }

  if (password.startsWith(repeatPassword)) {
    return "";
  }

  return "mismatch";
}

function getEmailError(email: string) {
  if (email === "") {
    return "Enter your email address.";
  }

  if (!isEmail(email)) {
    return "Enter a valid email address, like name@example.com.";
  }

  return "";
}

// Login only checks that a password was entered: the password rules belong to registration.
export function validateLogin({ email, password }: LoginValues) {
  const errors: FormErrors<LoginValues> = {};
  const emailError = getEmailError(email.trim());

  if (emailError) {
    errors.email = emailError;
  }

  if (password === "") {
    errors.password = "Enter your password.";
  }

  return errors;
}

// Passwords are never trimmed, so a space is rejected instead of silently removed.
function getNewPasswordErrors({ password, repeatPassword }: NewPasswordValues) {
  const errors: FormErrors<NewPasswordValues> = {};
  const passwordError = password === "" ? "Enter a password." : getPasswordProblem(password);

  if (passwordError) {
    errors.password = passwordError;
  }

  if (repeatPassword === "") {
    errors.repeatPassword = "Repeat your password.";
  } else if (repeatPassword !== password) {
    errors.repeatPassword = PASSWORDS_DIFFER_MESSAGE;
  }

  return errors;
}

export function validateRegister({ username, email, password, repeatPassword }: RegisterValues) {
  const errors: FormErrors<RegisterValues> = getNewPasswordErrors({ password, repeatPassword });
  const trimmedUsername = username.trim();
  const emailError = getEmailError(email.trim());

  if (trimmedUsername === "") {
    errors.username = "Enter a username.";
  } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
    errors.username = "Use only Latin letters (A–Z) and numbers, with no spaces.";
  } else if (
    trimmedUsername.length < USERNAME_MIN_LENGTH ||
    trimmedUsername.length > USERNAME_MAX_LENGTH
  ) {
    errors.username = `Username must be ${USERNAME_MIN_LENGTH}–${USERNAME_MAX_LENGTH} characters.`;
  }

  if (emailError) {
    errors.email = emailError;
  }

  return errors;
}

// The current password only has to be there: it may be older than today's rules.
export function validatePasswordChange({ currentPassword, password, repeatPassword }: PasswordChangeValues) {
  const errors: FormErrors<PasswordChangeValues> = getNewPasswordErrors({ password, repeatPassword });

  if (currentPassword === "") {
    errors.currentPassword = "Enter your current password.";
  } else if (!errors.password && password === currentPassword) {
    errors.password = SAME_PASSWORD_MESSAGE;
  }

  return errors;
}

// The name guards against a slip, the password proves who it is.
export function validateDeletion({ confirmation, password }: DeletionValues, username: string) {
  const errors: FormErrors<DeletionValues> = {};

  if (confirmation.trim().replace(/^@/, "").toLowerCase() !== username) {
    errors.confirmation = `Enter your username, @${username}.`;
  }

  if (password === "") {
    errors.password = "Enter your current password.";
  }

  return errors;
}

const WEAK_PASSWORD_REASONS: Record<string, string | undefined> = {
  length: "It is too short.",
  characters: "It needs an uppercase letter, a lowercase letter, a number and a special character.",
};

function getWeakPasswordMessage(reasons: string[] | undefined) {
  const knownReasons = Array.isArray(reasons) ? reasons : [];

  if (knownReasons.includes("pwned")) {
    return "This password appeared in a data leak. Please choose another.";
  }

  const explanations = knownReasons.map((reason) => WEAK_PASSWORD_REASONS[reason]).filter(Boolean);

  return ["Please choose a stronger password.", ...explanations].join(" ");
}

// Supabase answers with one of two codes, but with the same words
function isCurrentPasswordError({ code, message }: AuthErrorLike) {
  return Boolean(code?.startsWith("current_password_") || message?.startsWith("Current password required"));
}

export function getAuthErrorMessage(error: unknown) {
  if (!error) {
    return getErrorMessage(error);
  }

  const authError = error as AuthErrorLike;
  const { code, status } = authError;
  const message = String(authError.message ?? "");

  // Checked first: Supabase reports every HTTP 500 as a retryable fetch error ("Can't reach the
  // server"), but this one usually means the username was taken a moment ago.
  if (message.includes("Database error saving new user")) {
    return "That username is no longer available. Please choose another.";
  }

  if (code === "invalid_credentials" || message.includes("Invalid login credentials")) {
    return "Wrong email or password.";
  }

  if (code === "user_already_exists" || message.includes("User already registered")) {
    return EMAIL_TAKEN_MESSAGE;
  }

  if (isCurrentPasswordError(authError)) {
    return WRONG_PASSWORD_MESSAGE;
  }

  if (code === "same_password") {
    return SAME_PASSWORD_MESSAGE;
  }

  // A setting in Supabase: then a login older than a day isn't enough for a new password
  if (code === "reauthentication_needed") {
    return "Please log out and log in again, then change your password.";
  }

  if (authError.name === "AuthSessionMissingError") {
    return "Your login has ended. Please log in again.";
  }

  if (code === "weak_password") {
    return getWeakPasswordMessage(authError.reasons);
  }

  // Only a fallback: validateRegister already checks the 72-byte limit
  if (code === "validation_failed" && /password/i.test(message)) {
    return `Your password is too long. Please use at most ${PASSWORD_MAX_LENGTH} characters.`;
  }

  // Supabase checks email addresses more strictly than the form (e.g. "name@mail..com")
  if (code === "email_address_invalid" || (code === "validation_failed" && /email/i.test(message))) {
    return "This email address isn't valid. Please check it for typos.";
  }

  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || status === 429) {
    return "Too many attempts. Please wait a minute and try again.";
  }

  return getErrorMessage(error);
}

// Deleting an account logs in again first. Nobody typed the email there, so only the password can be wrong.
export function getDeletionErrorMessage(error: unknown) {
  const isWrongPassword = (error as AuthErrorLike | null)?.code === "invalid_credentials";
  return isWrongPassword ? WRONG_PASSWORD_MESSAGE : getAuthErrorMessage(error);
}

export function getAuthErrorField(error: unknown) {
  const authError = error as AuthErrorLike | null | undefined;
  const code = authError?.code;
  const message = String(authError?.message ?? "");

  if (message.includes("Database error saving new user")) {
    return "username";
  }

  if (authError && isCurrentPasswordError(authError)) {
    return "currentPassword";
  }

  if (
    code === "invalid_credentials" ||
    code === "weak_password" ||
    code === "same_password" ||
    (code === "validation_failed" && /password/i.test(message))
  ) {
    return "password";
  }

  if (
    code === "user_already_exists" ||
    message.includes("User already registered") ||
    code === "email_address_invalid" ||
    (code === "validation_failed" && /email/i.test(message))
  ) {
    return "email";
  }

  return "";
}
