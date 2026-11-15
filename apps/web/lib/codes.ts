import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** A random URL-safe code, used for share links and invite links. */
export function randomCode(bytes = 9): string {
  return randomBytes(bytes).toString("base64url");
}

/** Sign a value so a cookie can prove who set it. */
export function sign(value: string, secret: string): string {
  const mac = createHmac("sha256", secret).update(value).digest("base64url");
  return `${value}.${mac}`;
}

/** Return the value if the signature is valid, otherwise null. */
export function verify(signed: string | undefined, secret: string): string | null {
  if (!signed) return null;
  const dot = signed.lastIndexOf(".");
  if (dot <= 0) return null;
  const value = signed.slice(0, dot);
  const expected = Buffer.from(sign(value, secret));
  const given = Buffer.from(signed);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return value;
}
