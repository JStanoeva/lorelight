import { describe, expect, it } from "vitest";
import {
  getAuthErrorField,
  getAuthErrorMessage,
  getDeletionErrorMessage,
  getMatchState,
  getPasswordChecks,
  getPasswordHint,
  validateDeletion,
  validateLogin,
  validatePasswordChange,
  validateRegister,
} from "./authValidation.ts";

const validForm = {
  username: "lanternkeeper",
  email: "name@example.com",
  password: "Lantern1!",
  repeatPassword: "Lantern1!",
};

const usernameCharactersError = "Use only Latin letters (A–Z) and numbers, with no spaces.";
const usernameLengthError = "Username must be 3–30 characters.";
const passwordTooLongError = "Use at most 72 characters.";
const passwordCharactersError = "Use only Latin letters (A–Z), numbers and symbols, with no spaces.";

describe("getPasswordChecks", () => {
  it("checks length, uppercase, lowercase, number and special character, in that order", () => {
    const checks = getPasswordChecks("lantern1");

    expect(checks.map((check) => check.id)).toEqual(["length", "uppercase", "lowercase", "number", "special"]);
    expect(checks.map((check) => check.isMet)).toEqual([true, false, true, true, false]);
  });

  it("counts an emoji as one character for the 8-character rule", () => {
    expect(getPasswordChecks("Ab1!🌙🌙")[0].isMet).toBe(false);
    expect(getPasswordChecks("Ab1!🌙🌙🌙🌙")[0].isMet).toBe(true);
  });

  it("doesn't count more than 72 characters as a good length", () => {
    expect(getPasswordChecks("a".repeat(72))[0].isMet).toBe(true);
    expect(getPasswordChecks("a".repeat(73))[0].isMet).toBe(false);
  });
});

describe("getPasswordHint", () => {
  it("names all rules before the first letter, then only what's missing", () => {
    expect(getPasswordHint("")).toBe("8–72 characters, A–Z, a–z, a number and a symbol. No spaces.");
    expect(getPasswordHint("a")).toBe(
      "You need at least 8 characters, an uppercase letter, a number, and a symbol.",
    );
    expect(getPasswordHint("lantern1")).toBe("You need an uppercase letter and a symbol.");
    expect(getPasswordHint("Lantern12")).toBe("You need a symbol.");
    expect(getPasswordHint("Lantern1!")).toBe("All five requirements met.");
  });

  it("counts a colon and a backslash as symbols", () => {
    expect(getPasswordHint("Lantern1:")).toBe("All five requirements met.");
    // "\\" is one backslash in JavaScript
    expect(getPasswordHint("Lantern1\\")).toBe("All five requirements met.");
  });

  it("mentions letters that aren't allowed and too many of them first", () => {
    expect(getPasswordHint("Lantern1 ")).toBe(passwordCharactersError);
    expect(getPasswordHint("я")).toBe(passwordCharactersError);
    expect(getPasswordHint("a".repeat(73))).toBe(passwordTooLongError);
  });
});

describe("getMatchState", () => {
  it("says match or mismatch, but stays quiet while the repeat is empty or still the start", () => {
    expect(getMatchState("Lantern1!", "")).toBe("");
    expect(getMatchState("Lantern1!", "Lant")).toBe("");
    expect(getMatchState("Lantern1!", "Lantern1!")).toBe("match");
    expect(getMatchState("Lantern1!", "Lanx")).toBe("mismatch");
  });
});

describe("validateLogin", () => {
  it("asks for both fields, and treats an email of only spaces as empty", () => {
    expect(validateLogin({ email: "   ", password: "" })).toEqual({
      email: "Enter your email address.",
      password: "Enter your password.",
    });
  });

  it("rejects an invalid email, trims a valid one, and skips the password rules, which belong to Register", () => {
    expect(validateLogin({ email: "name@example", password: "x" })).toEqual({
      email: "Enter a valid email address, like name@example.com.",
    });
    expect(validateLogin({ email: " name@example.com ", password: "x" })).toEqual({});
  });
});

describe("validateRegister", () => {
  it("accepts a valid form, in any letter case and with spaces around the username", () => {
    expect(validateRegister(validForm)).toEqual({});
    expect(validateRegister({ ...validForm, username: "  Lantern42 " })).toEqual({});
  });

  it("rejects an empty username and one with spaces or symbols inside", () => {
    expect(validateRegister({ ...validForm, username: "   " }).username).toBe("Enter a username.");
    expect(validateRegister({ ...validForm, username: "lantern keeper" }).username).toBe(usernameCharactersError);
    expect(validateRegister({ ...validForm, username: "lantern_keeper" }).username).toBe(usernameCharactersError);
  });

  it("accepts a username of 3 and 30 characters and rejects 2 and 31", () => {
    expect(validateRegister({ ...validForm, username: "abc" })).toEqual({});
    expect(validateRegister({ ...validForm, username: "a".repeat(30) })).toEqual({});
    expect(validateRegister({ ...validForm, username: "ab" }).username).toBe(usernameLengthError);
    expect(validateRegister({ ...validForm, username: "a".repeat(31) }).username).toBe(usernameLengthError);
  });

  it("asks for a password, and needs at least 8 characters and all 5 rules", () => {
    expect(validateRegister({ ...validForm, password: "" }).password).toBe("Enter a password.");
    expect(validateRegister({ ...validForm, password: "Lore123!", repeatPassword: "Lore123!" })).toEqual({});
    expect(validateRegister({ ...validForm, password: "Lore12!", repeatPassword: "Lore12!" }).password).toBe(
      "You need at least 8 characters.",
    );
    expect(validateRegister({ ...validForm, password: "Lantern12", repeatPassword: "Lantern12" }).password).toBe(
      "You need a symbol.",
    );
  });

  it("accepts a password of exactly 72 characters and rejects 73", () => {
    const password72 = `Lantern1!${"a".repeat(63)}`;
    const password73 = `Lantern1!${"a".repeat(64)}`;

    expect(validateRegister({ ...validForm, password: password72, repeatPassword: password72 })).toEqual({});
    expect(validateRegister({ ...validForm, password: password73, repeatPassword: password73 }).password).toBe(
      passwordTooLongError,
    );
  });

  it("accepts every symbol on the keyboard", () => {
    const password = "Aa1!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";

    expect(validateRegister({ ...validForm, password, repeatPassword: password })).toEqual({});
  });

  it("rejects spaces, other alphabets, accented letters and emoji", () => {
    expect(validateRegister({ ...validForm, password: "Lantern 1!" }).password).toBe(passwordCharactersError);
    expect(validateRegister({ ...validForm, password: "Lantern1!я" }).password).toBe(passwordCharactersError);
    expect(validateRegister({ ...validForm, password: "Läntern1!" }).password).toBe(passwordCharactersError);
    expect(validateRegister({ ...validForm, password: "Lantern1!🌙" }).password).toBe(passwordCharactersError);
  });

  it("asks to repeat the password, and never trims it", () => {
    expect(validateRegister({ ...validForm, repeatPassword: "" }).repeatPassword).toBe("Repeat your password.");
    expect(validateRegister({ ...validForm, repeatPassword: "Lantern1! " }).repeatPassword).toBe(
      "The passwords don't match.",
    );
  });
});

describe("validatePasswordChange", () => {
  const validChange = { currentPassword: "old one", password: "Lantern1!", repeatPassword: "Lantern1!" };

  it("asks for the current password, but doesn't hold it to today's rules", () => {
    expect(validatePasswordChange(validChange)).toEqual({});
    expect(validatePasswordChange({ ...validChange, currentPassword: "" })).toEqual({
      currentPassword: "Enter your current password.",
    });
  });

  it("checks the new password and its repeat like Register", () => {
    expect(validatePasswordChange({ ...validChange, password: "", repeatPassword: "" })).toEqual({
      password: "Enter a password.",
      repeatPassword: "Repeat your password.",
    });
    expect(validatePasswordChange({ ...validChange, password: "Lantern12" })).toEqual({
      password: "You need a symbol.",
      repeatPassword: "The passwords don't match.",
    });
  });

  it("wants a different password", () => {
    expect(validatePasswordChange({ ...validChange, currentPassword: "Lantern1!" })).toEqual({
      password: "Choose a password that's different from your current one.",
    });
  });
});

describe("validateDeletion", () => {
  it("wants the account's own username, with or without the @", () => {
    for (const confirmation of ["@maker", "maker", " @Maker "]) {
      expect(validateDeletion({ confirmation, password: "x" }, "maker")).toEqual({});
    }
    for (const confirmation of ["", "@", "@makers", "@@maker", "@mak er"]) {
      expect(validateDeletion({ confirmation, password: "x" }, "maker")).toEqual({
        confirmation: "Enter your username, @maker.",
      });
    }
  });

  it("wants the password too", () => {
    expect(validateDeletion({ confirmation: "@maker", password: "" }, "maker")).toEqual({
      password: "Enter your current password.",
    });
  });
});

describe("getAuthErrorMessage", () => {
  it("explains why a password couldn't be changed", () => {
    const wrongPassword = "That isn't your current password.";
    const serverWords = "Current password required when setting new password.";

    expect(getAuthErrorMessage({ code: "current_password_invalid" })).toBe(wrongPassword);
    expect(getAuthErrorMessage({ code: "current_password_required" })).toBe(wrongPassword);
    expect(getAuthErrorMessage({ message: serverWords })).toBe(wrongPassword);
    expect(getAuthErrorMessage({ code: "same_password" })).toBe(
      "Choose a password that's different from your current one.",
    );
    expect(getAuthErrorMessage({ code: "reauthentication_needed" })).toBe(
      "Please log out and log in again, then change your password.",
    );
    expect(getAuthErrorMessage({ name: "AuthSessionMissingError" })).toBe("Your login has ended. Please log in again.");
  });

  it("turns Supabase errors into readable messages", () => {
    expect(getAuthErrorMessage({ code: "invalid_credentials" })).toBe("Wrong email or password.");
    expect(getAuthErrorMessage({ code: "user_already_exists" })).toBe("An account with this email already exists.");
    expect(getAuthErrorMessage({ code: "weak_password", reasons: ["length"] })).toBe(
      "Please choose a stronger password. It is too short.",
    );
    expect(getAuthErrorMessage({ status: 429 })).toBe("Too many attempts. Please wait a minute and try again.");
  });

  it("asks for another password, not a stronger one, when it was leaked", () => {
    const message = "This password appeared in a data leak. Please choose another.";

    expect(getAuthErrorMessage({ code: "weak_password", reasons: ["pwned"] })).toBe(message);
    expect(getAuthErrorMessage({ code: "weak_password", reasons: ["length", "pwned"] })).toBe(message);
  });

  it("explains a username taken a moment ago instead of showing the network message", () => {
    const error = { name: "AuthRetryableFetchError", status: 500, message: "Database error saving new user" };

    expect(getAuthErrorMessage(error)).toBe("That username is no longer available. Please choose another.");
  });
});

describe("getDeletionErrorMessage", () => {
  it("speaks of the password alone, and otherwise like the other forms", () => {
    expect(getDeletionErrorMessage({ code: "invalid_credentials" })).toBe("That isn't your current password.");
    expect(getDeletionErrorMessage({ status: 429 })).toBe("Too many attempts. Please wait a minute and try again.");
  });
});

describe("getAuthErrorField", () => {
  it("names the field an error is about, or none", () => {
    expect(getAuthErrorField({ message: "Database error saving new user" })).toBe("username");
    expect(getAuthErrorField({ code: "invalid_credentials" })).toBe("password");
    expect(getAuthErrorField({ code: "current_password_invalid" })).toBe("currentPassword");
    expect(getAuthErrorField({ code: "same_password" })).toBe("password");
    expect(getAuthErrorField({ code: "user_already_exists" })).toBe("email");
    expect(getAuthErrorField(new TypeError("Failed to fetch"))).toBe("");
  });
});
