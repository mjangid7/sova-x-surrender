import { cookies } from "next/headers";
import { z } from "zod";
import { waitlistSignup } from "@surrender/shared";
import { sign } from "@/lib/codes";
import { config } from "@/lib/config";
import { INVITE_COOKIE, RESULT_COOKIE, SIGNUP_COOKIE, YEAR, cookieOptions } from "@/lib/cookies";
import { locale } from "@/lib/i18n";
import { store } from "@/lib/store";
import { visitor } from "@/lib/visitor";

const body = waitlistSignup.omit({ headline_variant: true, invited_by: true }).extend({
  relationship: z.enum(["single", "partnered"]),
  consent: z.literal(true),
});

/** Adds a person to the waitlist, with their recorded consent. */
export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid", issues: parsed.error.issues }, { status: 400 });
  }
  const { consent: _consent, ...data } = parsed.data;
  const jar = await cookies();
  const v = await visitor();
  const resultCode = (jar.get(RESULT_COOKIE)?.value ?? "").split(",").filter(Boolean).at(-1);
  const id = await store().addSignup({
    ...data,
    contact: data.contact.toLowerCase(),
    headline_variant: v.variant,
    language: await locale(),
    invite_code: jar.get(INVITE_COOKIE)?.value ?? null,
    result_code: resultCode ?? null,
  });
  if (!id) return Response.json({ error: "already_joined" }, { status: 409 });
  jar.set(SIGNUP_COOKIE, sign(id, config().secret), { ...cookieOptions, maxAge: YEAR });
  return Response.json({ ok: true, relationship: data.relationship }, { status: 201 });
}
