import { cookies } from "next/headers";
import { INVITE_COOKIE, cookieOptions } from "@/lib/cookies";

/** Stores the invite code in a cookie, so a later sign-up in this browser is credited. */
export async function POST(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(code)) return new Response(null, { status: 400 });
  (await cookies()).set(INVITE_COOKIE, code, { ...cookieOptions, maxAge: 60 * 60 * 24 * 30 });
  return new Response(null, { status: 204 });
}
