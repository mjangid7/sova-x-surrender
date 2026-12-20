import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sign, verify } from "./codes";

/**
 * Founder sign-in sessions for the dashboard and the content admin page.
 *
 * Each sign-in gets its own random session id and an expiry, signed with SITE_SECRET. The
 * session also carries a fingerprint of the current password and one-time code secret, so
 * changing either ends every session at once. DASHBOARD_SESSIONS_AFTER (an ISO time) ends
 * every session issued before it, without changing the password.
 */
export const SESSION_HOURS = 8;
const VERSION = "s1";

export interface FounderSecrets {
  password: string;
  totpSecret: string | null;
  /** Sessions issued before this time are refused. */
  sessionsAfter: Date | null;
}

/** Changes whenever the password or the one-time code secret does. Not reversible. */
export function fingerprint(secrets: Pick<FounderSecrets, "password" | "totpSecret">): string {
  return createHash("sha256")
    .update(`founder:${secrets.password}:${secrets.totpSecret ?? ""}`)
    .digest("base64url")
    .slice(0, 22);
}

export function newSession(
  secrets: FounderSecrets,
  siteSecret: string,
  now = Date.now(),
): { value: string; maxAge: number } {
  const id = randomBytes(18).toString("base64url");
  const expires = now + SESSION_HOURS * 60 * 60 * 1000;
  return {
    value: sign(`${VERSION}.${now}.${expires}.${id}.${fingerprint(secrets)}`, siteSecret),
    maxAge: SESSION_HOURS * 60 * 60,
  };
}

/** Whether a cookie value is a live session for the current secrets. */
export function isLiveSession(
  cookie: string | undefined,
  secrets: FounderSecrets,
  siteSecret: string,
  now = Date.now(),
): boolean {
  const value = verify(cookie, siteSecret);
  if (!value) return false;
  const [version, issued, expires, id, print] = value.split(".");
  if (version !== VERSION || !id || !print) return false;
  const issuedAt = Number(issued);
  const expiresAt = Number(expires);
  if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt)) return false;
  if (now >= expiresAt || issuedAt > now + 60_000) return false;
  if (secrets.sessionsAfter && issuedAt < secrets.sessionsAfter.getTime()) return false;
  const want = Buffer.from(fingerprint(secrets));
  const got = Buffer.from(print);
  return want.length === got.length && timingSafeEqual(want, got);
}
