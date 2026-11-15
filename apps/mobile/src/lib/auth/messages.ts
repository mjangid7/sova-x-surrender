import type { Messages } from "@surrender/shared";
import type { AuthError } from "./types";

export function authErrorMessage(m: Messages, error: AuthError): string {
  switch (error) {
    case "invalid_code":
      return m.app.codeInvalid;
    case "rate_limited":
      return m.app.tooMany;
    case "network":
      return m.app.networkError;
  }
}
