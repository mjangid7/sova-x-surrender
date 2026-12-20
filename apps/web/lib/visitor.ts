import "server-only";
import { cookies } from "next/headers";
import { randomCode } from "./codes";
import { config } from "./config";
import { HEADLINE_COOKIE, VISITOR_COOKIE, YEAR, cookieOptions } from "./cookies";

/** The visitor id and headline variant for this browser, creating them on first use. */
export async function visitor(preferred?: string): Promise<{ id: string; variant: string }> {
  const jar = await cookies();
  const variants = config().headlineVariants;
  let id = jar.get(VISITOR_COOKIE)?.value;
  let variant = jar.get(HEADLINE_COOKIE)?.value;
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    id = randomCode(12);
    jar.set(VISITOR_COOKIE, id, { ...cookieOptions, maxAge: YEAR });
  }
  if (!variant || !variants.includes(variant)) {
    variant =
      preferred && variants.includes(preferred)
        ? preferred
        : (variants[Math.floor(Math.random() * variants.length)] ?? "a");
    jar.set(HEADLINE_COOKIE, variant, { ...cookieOptions, maxAge: YEAR });
  }
  return { id, variant };
}

/** The headline to show on a page render, which cannot set cookies itself. */
export async function headlineForRender(): Promise<string> {
  const variants = config().headlineVariants;
  const current = (await cookies()).get(HEADLINE_COOKIE)?.value;
  if (current && variants.includes(current)) return current;
  return variants[Math.floor(Math.random() * variants.length)] ?? "a";
}
