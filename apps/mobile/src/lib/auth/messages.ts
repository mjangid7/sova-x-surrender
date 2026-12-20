import { format, type Messages } from "@sova/shared";
import type { AuthError } from "./types";

export function authErrorMessage(
  m: Messages,
  error: AuthError,
  retryAfterSeconds?: number,
): string {
  switch (error) {
    case "invalid_code":
      return m.app.codeInvalid;
    case "rate_limited":
      return retryAfterSeconds && retryAfterSeconds > 90
        ? format(m.app.lockedOut, { minutes: Math.ceil(retryAfterSeconds / 60) })
        : m.app.tooMany;
    case "network":
      return m.app.networkError;
  }
}
