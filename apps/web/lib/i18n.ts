import "server-only";
import { cookies } from "next/headers";
import { isLocale, messages, type Locale, type Messages } from "@surrender/shared";

export const LANG_COOKIE = "lang";

export async function locale(): Promise<Locale> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return isLocale(value) ? value : "en";
}

export async function t(): Promise<Messages> {
  return messages[await locale()];
}
