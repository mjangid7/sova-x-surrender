import { ageOn, type RelationshipStatus } from "@surrender/shared";
import {
  bandOf,
  clampAge,
  stageCheckDue,
  stageFromStatus,
  type Stage,
} from "@surrender/shared/engine";
import { config } from "@/lib/config";
import { useProfile } from "@/lib/queries";
import { looks, type Look } from "@/lib/look";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

export interface LifeStage {
  age: number;
  stage: Stage;
  look: Look;
  /** True until the member picks a stage, and again every 30 days. */
  checkDue: boolean;
  /** True when the member picked the stage (not guessed from the profile). */
  chosen: boolean;
  /** Engaged or married (or picked a settling/committed stage): already with someone. */
  inRelationship: boolean;
}

const TAKEN: readonly RelationshipStatus[] = ["engaged", "married"];
const TAKEN_STAGES: readonly Stage[] = ["settling", "committed"];

/**
 * Whether Match (meeting new people) is open to this member. It is off for the build unless
 * switched on, and always off for someone already engaged or married: they get Us instead.
 */
export function useMatchVisible(): boolean {
  const { inRelationship } = useLifeStage();
  return config.matchEnabled && !inRelationship;
}

/** The member's age and stage, which pick the feed, the look and the coach's focus. */
export function useLifeStage(): LifeStage {
  const { state } = usePreview();
  const { data: profile } = useProfile();
  const saved = state.lifeStage;
  const fromProfile = profile?.date_of_birth ? ageOn(profile.date_of_birth, new Date()) : 26;
  const age = clampAge(saved?.age ?? fromProfile);
  const stage =
    saved?.stage ?? stageFromStatus(profile?.relationship_status as RelationshipStatus | undefined);
  return {
    age,
    stage,
    look: looks[bandOf(age)],
    checkDue: stageCheckDue(saved?.askedAt, today()),
    chosen: !!saved,
    inRelationship:
      TAKEN.includes(profile?.relationship_status as RelationshipStatus) ||
      (!!saved && TAKEN_STAGES.includes(saved.stage)),
  };
}
