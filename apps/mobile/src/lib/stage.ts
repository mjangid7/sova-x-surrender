import { ageOn, type RelationshipStatus } from "@sova/shared";
import {
  bandOf,
  clampAge,
  restartingSituations,
  situationFromStatus,
  situationStage,
  STAGE_CHECK_DAYS,
  stageCheckDue,
  type Situation,
  type Stage,
} from "@sova/shared/engine";
import { config } from "@/lib/config";
import { useEntitlements, useProfile } from "@/lib/queries";
import { looks, type Look } from "@/lib/look";
import { today } from "@/lib/dates";
import { useMember } from "@/member/store";
import type { Gender } from "@/learn/growth";
import type { Me } from "@/learn/personal";

export interface LifeStage {
  age: number;
  stage: Stage;
  look: Look;
  /** True until the member picks a stage, and again every 30 days. */
  checkDue: boolean;
  /**
   * Where they are can change only once the 30 days are up, so the feed follows real
   * progress, not day-to-day moods. The day it opens again, or null when it is open now.
   */
  lockedUntil: string | null;
  /** When they last said where they are. */
  askedAt: string | null;
  /** True when the member picked the stage (not guessed from the profile). */
  chosen: boolean;
  /** Dating, in a relationship, it's complicated, engaged or married: already with someone. */
  inRelationship: boolean;
  /** Man or woman, or null when the member prefers not to say. */
  gender: Gender | null;
  /** Where exactly they are: single, looking, engaged, divorced… Picks its own content. */
  situation: Situation;
  /** Has children. */
  kids: boolean;
  /** Separated, divorced or widowed: starting again. */
  restarting: boolean;
  /** Gender, age and stage together, for the personalisation rules in learn/personal. */
  me: Me;
}

/** Already with someone for the long run: Match (meeting new people) is closed to them. */
const TAKEN: readonly Situation[] = ["dating", "relationship", "complicated", "engaged", "married"];

/**
 * Whether Match (meeting new people) is open to this member. It needs the
 * build switch and the server's match_enabled flag (off until Phase 3), and
 * is always off for someone already engaged or married: they get Us instead.
 */
export function useMatchVisible(): boolean {
  const { inRelationship } = useLifeStage();
  const { data } = useEntitlements();
  return config.matchEnabled && data?.flags.matchEnabled === true && !inRelationship;
}

/** Whether Us is open: the server's us_enabled flag, off until Phase 2. */
export function useUsVisible(): boolean {
  const { data } = useEntitlements();
  return data?.flags.usEnabled === true;
}

/**
 * The member's gender, age and situation, which pick the feed, the look and the coach's
 * focus. The situation decides the stage; older saves that only have a stage keep it.
 */
export function useLifeStage(): LifeStage {
  const { state } = useMember();
  const { data: profile } = useProfile();
  const saved = state.lifeStage;
  const fromProfile = profile?.date_of_birth ? ageOn(profile.date_of_birth, new Date()) : 26;
  const age = clampAge(saved?.age ?? fromProfile);
  const situation =
    saved?.situation ??
    situationFromStatus(profile?.relationship_status as RelationshipStatus | undefined);
  const stage: Stage = saved?.situation
    ? situationStage[saved.situation]
    : (saved?.stage ?? situationStage[situation]);
  const gender = state.gender;
  const kids = !!saved?.kids;
  const restarting = restartingSituations.includes(situation);
  return {
    age,
    stage,
    gender,
    situation,
    kids,
    restarting,
    me: { gender, age, stage, restarting, situation, kids },
    look: looks[bandOf(age)],
    checkDue: stageCheckDue(saved?.askedAt, today()),
    lockedUntil:
      saved?.askedAt && !stageCheckDue(saved.askedAt, today())
        ? dayAfter(saved.askedAt.slice(0, 10), STAGE_CHECK_DAYS)
        : null,
    askedAt: saved?.askedAt ?? null,
    chosen: !!saved,
    inRelationship: TAKEN.includes(situation) || stage === "committed",
  };
}

function dayAfter(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
