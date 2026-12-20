import { ageOn, MINIMUM_AGE } from "@surrender/shared";

/** Reads DD-MM-YYYY (also with / or .) into YYYY-MM-DD, or null if it is not a real date. */
export function parseBirthDate(input: string, today = new Date()): string | null {
  const match = input.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (!match) return null;
  const [, d, m, y] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d)
    return null;
  if (date > today || y < 1900) return null;
  return date.toISOString().slice(0, 10);
}

/**
 * Formats what someone types into DD-MM-YYYY as they type: "11121995" shows "11-12-1995".
 * Only digits count, so pasted dates with / or . and deleting a dash both behave.
 */
export function formatBirthDateInput(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

/** YYYY-MM-DD as DD-MM-YYYY, for showing a stored or picked date in the field. */
export function displayBirthDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

export function isAdult(dateOfBirth: string, today = new Date()): boolean {
  return ageOn(dateOfBirth, today) >= MINIMUM_AGE;
}

/** HH:MM in 24-hour time, or null. */
export function parseTime(input: string): string | null {
  const match = input.trim().match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
  return match ? `${match[1]?.padStart(2, "0")}:${match[2]}` : null;
}

export function partOfDay(now = new Date()): "morning" | "afternoon" | "evening" {
  const hour = now.getHours();
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}

/**
 * Reads "DD-MM-YYYY HH:MM" as India time into a Date, or null. Used to plan the weekly
 * check-in; the couple is in India, so India time avoids two phones disagreeing.
 */
export function parseIndiaDateTime(input: string): Date | null {
  const match = input.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\s+(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const [, d, mo, y, h, mi] = match.map(Number) as [number, number, number, number, number, number];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const utc = Date.UTC(y, mo - 1, d, h, mi) - (5 * 60 + 30) * 60_000;
  const date = new Date(utc);
  // Reject dates like 31-02 that roll over into the next month.
  const check = new Date(utc + (5 * 60 + 30) * 60_000);
  return check.getUTCDate() === d && check.getUTCMonth() === mo - 1 ? date : null;
}

const IST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });

/** Today as YYYY-MM-DD in India time. */
export const today = () => IST.format(new Date());

export function dayOffset(days: number, from = today()): string {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}
