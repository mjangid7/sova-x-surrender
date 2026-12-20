import { cookies } from "next/headers";
import { randomCode, verify } from "@/lib/codes";
import { config } from "@/lib/config";
import { SIGNUP_COOKIE } from "@/lib/cookies";
import { store } from "@/lib/store";

/** Creates a partner invite link for the person who just signed up in this browser. */
export async function POST() {
  const { secret, siteUrl } = config();
  const waitlistId = verify((await cookies()).get(SIGNUP_COOKIE)?.value, secret);
  if (!waitlistId) return Response.json({ error: "not_signed_up" }, { status: 401 });
  const code = randomCode();
  await store().createInvite(waitlistId, code);
  return Response.json({ code, url: `${siteUrl}/i/${code}` }, { status: 201 });
}
