import { MAX_AGE, MIN_AGE, type Stage } from "./schema";
import type { RelationshipStatus } from "../profile";

/** The five age bands the app's look and tone follow. */
export const bands = [
  { id: "spark", from: 18, to: 21 },
  { id: "bloom", from: 22, to: 25 },
  { id: "horizon", from: 26, to: 29 },
  { id: "hearth", from: 30, to: 34 },
  { id: "grove", from: 35, to: 40 },
] as const;
export type BandId = (typeof bands)[number]["id"];

export function clampAge(age: number): number {
  return Math.min(MAX_AGE, Math.max(MIN_AGE, Math.round(age)));
}

export function bandOf(age: number): BandId {
  const a = clampAge(age);
  return (bands.find((b) => a >= b.from && a <= b.to) ?? bands[0]).id;
}

/** A first guess at the stage from the profile, until the member picks one. */
export function stageFromStatus(status: RelationshipStatus | null | undefined): Stage {
  switch (status) {
    case "dating":
      return "dating";
    case "engaged":
      return "settling";
    case "married":
      return "committed";
    default:
      return "exploring";
  }
}

/** How often the app asks again where someone is. */
export const STAGE_CHECK_DAYS = 30;

export function stageCheckDue(askedAt: string | null | undefined, today: string): boolean {
  if (!askedAt) return true;
  const days = (Date.parse(today) - Date.parse(askedAt.slice(0, 10))) / 86_400_000;
  return !(days < STAGE_CHECK_DAYS);
}

interface Targeted {
  id: string;
  ages: readonly [number, number];
  stages: readonly Stage[];
}

/**
 * Items written for this age and stage, best fit first: items written for exactly this
 * age or year (a narrow range) come before broad ones.
 */
export function forYou<T extends Targeted>(items: readonly T[], age: number, stage: Stage): T[] {
  const a = clampAge(age);
  return items
    .filter((i) => i.ages[0] <= a && a <= i.ages[1] && i.stages.includes(stage))
    .map((item, index) => ({ item, index, width: item.ages[1] - item.ages[0] }))
    .sort((x, y) => x.width - y.width || x.index - y.index)
    .map((x) => x.item);
}

/** A small stable hash, so the item of the day is the same all day and differs by person. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** One item for the day, skipping ones already seen when possible. */
export function ofTheDay<T extends { id: string }>(
  items: readonly T[],
  day: string,
  seen: readonly string[] = [],
): T | undefined {
  const fresh = items.filter((i) => !seen.includes(i.id));
  const pool = fresh.length ? fresh : items;
  if (!pool.length) return undefined;
  return pool[hash(day) % pool.length];
}

/** A rotating slice of a list for a feed row, different each day. */
export function rotate<T>(items: readonly T[], day: string, count: number): T[] {
  if (items.length <= count) return [...items];
  const start = hash(`${day}:row`) % items.length;
  return Array.from({ length: count }, (_, i) => items[(start + i) % items.length] as T);
}
