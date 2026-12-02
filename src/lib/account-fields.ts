import "server-only";

import { isDatabaseError } from "./database-error";
import { FormError } from "./form-action";
import { passwordValidationMessage } from "./inventory-auth";

// null if left blank
export function newPassword(formData: FormData, key: string) {
  const password = String(formData.get(key) ?? "");
  if (!password) {
    return null;
  }
  if (password.length > 256) {
    throw new FormError("Password is too long.");
  }
  const message = passwordValidationMessage(password);
  if (message) {
    throw new FormError(message);
  }
  return password;
}

// the only unique columns on an account
export function accountWriteError(error: unknown) {
  return isDatabaseError(error, "P2002")
    ? new FormError("That email or username is already taken.")
    : error;
}
