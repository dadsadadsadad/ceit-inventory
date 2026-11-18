import "server-only";

import { stripControlCharacters } from "@/lib/clean-text";
import { FormError } from "@/lib/form-action";
import { isUuid } from "@/lib/ids";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const usernamePattern = /^[a-z0-9._-]{3,32}$/;

// "categoryId" -> "Category"
export function fieldLabel(key: string) {
  const words = key
    .replace(/Id$/, "")
    .replace(/([A-Z])/g, " $1")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// trimmed, null if blank, throws if too long
export function optionalText(
  formData: FormData,
  key: string,
  maxLength = 2_000,
  label = fieldLabel(key),
) {
  const value = stripControlCharacters(String(formData.get(key) ?? "")).trim();
  if (value.length > maxLength) {
    throw new FormError(`${label} is too long.`);
  }
  return value || null;
}

export function requiredText(
  formData: FormData,
  key: string,
  maxLength = 255,
  label = fieldLabel(key),
) {
  const value = optionalText(formData, key, maxLength, label);
  if (!value) {
    throw new FormError(`${label} is required.`);
  }
  return value;
}

// required with a minimum length, so a short answer gets a clearer error than "required"
export function textOfLength(
  formData: FormData,
  key: string,
  label: string,
  minLength: number,
  maxLength: number,
) {
  const value = requiredText(formData, key, maxLength, label);
  if (value.length < minLength) {
    throw new FormError(`${label} needs at least ${minLength} characters.`);
  }
  return value;
}

// one of a fixed set of values, the fallback when left blank
export function enumValue<T extends string>(
  formData: FormData,
  key: string,
  values: readonly T[],
  fallback: T,
  label = fieldLabel(key),
) {
  const value = optionalText(formData, key, 64, label);
  if (!value) {
    return fallback;
  }
  if (!values.includes(value as T)) {
    throw new FormError(`Pick a valid ${label.toLowerCase()}.`);
  }
  return value as T;
}

export function requiredEnum<T extends string>(
  formData: FormData,
  key: string,
  values: readonly T[],
  label = fieldLabel(key),
) {
  const value = requiredText(formData, key, 64, label);
  if (!values.includes(value as T)) {
    throw new FormError(`Pick a valid ${label.toLowerCase()}.`);
  }
  return value as T;
}

export function requiredUuid(formData: FormData, key: string, message: string) {
  const value = requiredText(formData, key, 64);
  if (!isUuid(value)) {
    throw new FormError(message);
  }
  return value;
}

export function optionalUuid(formData: FormData, key: string, message: string) {
  const value = optionalText(formData, key, 64);
  if (value && !isUuid(value)) {
    throw new FormError(message);
  }
  return value;
}

export function requiredEmail(formData: FormData) {
  const email = requiredText(formData, "email", 254, "Email address").toLowerCase();
  if (!emailPattern.test(email)) {
    throw new FormError("Enter a valid email address.");
  }
  return email;
}

export function requiredUsername(formData: FormData) {
  const username = requiredText(formData, "username", 32).toLowerCase();
  if (!usernamePattern.test(username)) {
    throw new FormError("Usernames are 3-32 letters, numbers, dots, dashes or underscores.");
  }
  return username;
}
