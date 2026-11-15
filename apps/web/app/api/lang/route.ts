import { cookies } from "next/headers";
import { isLocale } from "@surrender/shared";
import { YEAR, cookieOptions } from "@/lib/cookies";
import { LANG_COOKIE } from "@/lib/i18n";

/** Switches the interface language, then returns to the page the person was on. */
export async function POST(request: Request) {
  const form = await request.formData();
  const lang = form.get("lang");
  const back = String(form.get("back") ?? "/");
  if (isLocale(lang)) {
    (await cookies()).set(LANG_COOKIE, lang, { ...cookieOptions, httpOnly: false, maxAge: YEAR });
  }
  const safeBack = back.startsWith("/") && !back.startsWith("//") ? back : "/";
  return new Response(null, { status: 303, headers: { Location: safeBack } });
}
