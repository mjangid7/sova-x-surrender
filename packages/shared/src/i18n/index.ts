import { en, type Messages } from "./en";
export { en, hi };
import { hi } from "./hi";

export type { Messages };
export const locales = ["en", "hi"] as const;
export type Locale = (typeof locales)[number];

export const messages: Record<Locale, Messages> = { en, hi };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/** Fill {placeholders} in a message. Unknown placeholders are left as they are. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
