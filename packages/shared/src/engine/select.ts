import { MAX_AGE, MIN_AGE, type Situation, type Stage } from "./schema";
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

/** The engine stage each situation's generic feed comes from. */
export const situationStage: Record<Situation, Stage> = {
  single: "exploring",
  looking: "exploring",
  matchmaking: "settling",
  dating: "dating",
  relationship: "dating",
  complicated: "dating",
  engaged: "settling",
  married: "committed",
  separated: "exploring",
  divorced: "exploring",
  widowed: "exploring",
};

/** Separated, divorced or widowed: starting again after a marriage or long relationship. */
export const restartingSituations: readonly Situation[] = ["separated", "divorced", "widowed"];

/** A first guess at the situation from the profile, until the member picks one. */
export function situationFromStatus(status: RelationshipStatus | null | undefined): Situation {
  switch (status) {
    case "dating":
    case "engaged":
    case "married":
    case "separated":
    case "divorced":
      return status;
    default:
      return "single";
  }
}

interface Targeted {
  id: string;
  ages: readonly [number, number];
  stages: readonly Stage[];
  situations?: readonly Situation[] | undefined;
  withKids?: true | undefined;
}

/** Who someone is beyond age and stage: their exact situation, and whether they have children. */
export interface Circumstance {
  situation?: Situation | undefined;
  kids?: boolean | undefined;
}

/** Whether an item's situation and children targeting fit someone. */
export function fitsCircumstance(item: Targeted, who: Circumstance = {}): boolean {
  if (item.situations && !(who.situation && item.situations.includes(who.situation))) return false;
  if (item.withKids && !who.kids) return false;
  return true;
}

/**
 * Items written for this age and stage, best fit first: items written for the member's own
 * situation come first, then items written for exactly this age or year (a narrow range),
 * then broad ones. Items for other situations, or for parents when there are no children,
 * are left out.
 */
export function forYou<T extends Targeted>(
  items: readonly T[],
  age: number,
  stage: Stage,
  who: Circumstance = {},
): T[] {
  const a = clampAge(age);
  return items
    .filter(
      (i) =>
        i.ages[0] <= a && a <= i.ages[1] && i.stages.includes(stage) && fitsCircumstance(i, who),
    )
    .map((item, index) => ({
      item,
      index,
      width: item.ages[1] - item.ages[0] - (item.situations ? 100 : 0),
    }))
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
