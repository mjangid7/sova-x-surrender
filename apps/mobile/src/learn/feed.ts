import { useMemo } from "react";
import {
  engine,
  forYou,
  hash,
  ofTheDay,
  type Situation,
  type Topic,
  type Guide,
  type Question,
  type Stage,
  type Story as EngineStory,
} from "@surrender/shared/engine";
import { useLifeStage } from "@/lib/stage";
import type { Gender } from "./growth";
import { lean } from "./personal";
import { useInsight } from "./use-insight";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

export interface Feed {
  questions: Question[];
  stories: EngineStory[];
  guides: Guide[];
  /** Items written for the member's exact situation (single, divorced, engaged…). */
  situational: { questions: Question[]; stories: EngineStory[]; guides: Guide[] };
  questionOfDay: Question | undefined;
  storyOfDay: EngineStory | undefined;
  guideOfDay: Guide | undefined;
}

export interface FeedInput {
  age: number;
  stage: Stage;
  day: string;
  seen?: string[];
  gender?: Gender | null;
  situation?: Situation;
  kids?: boolean;
  /** Topics the coach picked from what the member shared; nudged up the feed. */
  boost?: Topic[];
}

/**
 * What the engine has for one person, best fit first:
 * 1. items written for their exact situation (a divorced person gets divorce items),
 * 2. then the generic items for their stage and age, which everyone at that stage shares,
 * 3. with items on their gender's focus topics nudged a few places up.
 * The item of the day alternates between situation items and generic ones, so both show.
 */
export function feedFor(input: FeedInput): Feed {
  const { age, stage, day, seen = [], gender = null, situation, kids = false, boost = [] } = input;
  const me = {
    gender,
    age,
    stage,
    restarting: false,
    situation: situation ?? situationStageDefault[stage],
    kids,
  };
  const who = { situation, kids };
  const questions = boostTopics(lean(forYou(engine.questions, age, stage, who), me), boost);
  const stories = boostTopics(lean(forYou(engine.stories, age, stage, who), me, 2), boost);
  const guides = boostTopics(lean(forYou(engine.guides, age, stage, who), me), boost);
  const key = `${age}:${stage}:${gender ?? ""}:${situation ?? ""}${kids ? ":k" : ""}`;

  function pick<T extends { id: string; situations?: readonly string[] | undefined }>(
    items: T[],
    kind: string,
    skip: readonly string[],
  ): T | undefined {
    const own = items.filter((i) => i.situations);
    const general = items.filter((i) => !i.situations);
    const top = gender ? general.slice(0, Math.max(6, Math.ceil(general.length / 2))) : general;
    const fresh = (list: T[]) => list.filter((i) => !skip.includes(i.id)).length > 0;
    const ownDay = hash(`${day}:${kind}:side`) % 2 === 0;
    const pool =
      own.length && (ownDay || !top.length || !fresh(top)) && fresh(own)
        ? own
        : top.length
          ? top
          : own;
    return ofTheDay(pool, `${day}:${kind}:${key}`, skip);
  }

  return {
    questions,
    stories,
    guides,
    situational: {
      questions: questions.filter((q) => q.situations),
      stories: stories.filter((s) => s.situations),
      guides: guides.filter((g) => g.situations),
    },
    questionOfDay: pick(questions, "q", seen),
    storyOfDay: pick(stories, "s", seen),
    guideOfDay: pick(guides, "g", []),
  };
}

/** Moves items on the boosted topics a few places up, keeping situation items first. */
function boostTopics<T extends { topic: Topic; situations?: readonly string[] | undefined }>(
  items: T[],
  boost: readonly Topic[],
): T[] {
  if (!boost.length) return items;
  return items
    .map((item, index) => ({
      item,
      score: index - (boost.includes(item.topic) ? 5 : 0) - (item.situations ? 1000 : 0),
    }))
    .sort((a, b) => a.score - b.score)
    .map((x) => x.item);
}

/** For callers that only know the stage. */
const situationStageDefault: Record<Stage, Situation> = {
  exploring: "single",
  dating: "dating",
  settling: "engaged",
  committed: "married",
};

/** The member's own feed: changes with their gender, age, situation and the day. */
export function useFeed(stageOverride?: Stage): Feed {
  const { age, stage, gender, situation, kids } = useLifeStage();
  const { state } = usePreview();
  const boost = useInsight().plan.boost;
  const boostKey = boost.join(",");
  const day = today();
  const seenKey = [...state.storiesRead, ...Object.keys(state.reflections)].join(",");
  const use = stageOverride ?? stage;
  return useMemo(
    () =>
      feedFor({
        age,
        stage: use,
        day,
        seen: seenKey ? seenKey.split(",") : [],
        gender,
        situation,
        kids,
        boost: boostKey ? (boostKey.split(",") as Topic[]) : [],
      }),
    [age, use, day, seenKey, gender, situation, kids, boostKey],
  );
}
