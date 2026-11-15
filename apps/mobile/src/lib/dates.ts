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
