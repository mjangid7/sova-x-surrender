import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export interface Session {
  memberId: string;
  /** When the login token was issued, in seconds since the epoch. */
  issuedAt: number;
}

/** Returns the member from a verified Supabase login token, or null. */
export type VerifyToken = (token: string) => Promise<Session | null>;

/**
 * Export and account deletion ask for the login code again (05-security-and-privacy.md,
 * "A stolen or swapped SIM"). The app verifies a fresh code, which issues a new token,
 * and these endpoints accept only a token issued in the last ten minutes.
 */
export const FRESH_LOGIN_SECONDS = 10 * 60;

export function isFresh(session: Session, now: Date): boolean {
  return now.getTime() / 1000 - session.issuedAt <= FRESH_LOGIN_SECONDS;
}

/**
 * Verifies Supabase Auth tokens: asymmetric keys from the project's JWKS endpoint,
 * or the legacy shared secret if one is configured.
 */
export function supabaseVerifier(options: {
  supabaseUrl: string;
  jwtSecret?: string | undefined;
}): VerifyToken {
  const jwks = createRemoteJWKSet(new URL(`${options.supabaseUrl}/auth/v1/.well-known/jwks.json`));
  const secret = options.jwtSecret ? new TextEncoder().encode(options.jwtSecret) : null;
  return async (token) => {
    try {
      let payload: JWTPayload;
      if (secret) ({ payload } = await jwtVerify(token, secret, { audience: "authenticated" }));
      else ({ payload } = await jwtVerify(token, jwks, { audience: "authenticated" }));
      return typeof payload.sub === "string" && typeof payload.iat === "number"
        ? { memberId: payload.sub, issuedAt: payload.iat }
        : null;
    } catch {
      return null;
    }
  };
}

export function bearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7) : null;
}
