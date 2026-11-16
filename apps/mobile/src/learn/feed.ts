import { useMemo } from "react";
import {
  engine,
  forYou,
  ofTheDay,
  type Guide,
  type Question,
  type Stage,
  type Story as EngineStory,
} from "@surrender/shared/engine";
import { useLifeStage } from "@/lib/stage";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

export interface Feed {
  questions: Question[];
  stories: EngineStory[];
  guides: Guide[];
  questionOfDay: Question | undefined;
  storyOfDay: EngineStory | undefined;
  guideOfDay: Guide | undefined;
}

/** What the engine has for one age and stage, best fit first. */
export function feedFor(age: number, stage: Stage, day: string, seen: string[] = []): Feed {
  const questions = forYou(engine.questions, age, stage);
  const stories = forYou(engine.stories, age, stage);
  const guides = forYou(engine.guides, age, stage);
  return {
    questions,
    stories,
    guides,
    questionOfDay: ofTheDay(questions, `${day}:q:${age}:${stage}`, seen),
    storyOfDay: ofTheDay(stories, `${day}:s:${age}:${stage}`, seen),
    guideOfDay: ofTheDay(guides, `${day}:g:${age}:${stage}`),
  };
}

/** The member's own feed: changes with their age, stage and the day. */
export function useFeed(stageOverride?: Stage): Feed {
  const { age, stage } = useLifeStage();
  const { state } = usePreview();
  const day = today();
  const seenKey = [...state.storiesRead, ...Object.keys(state.reflections)].join(",");
  const use = stageOverride ?? stage;
  return useMemo(
    () => feedFor(age, use, day, seenKey ? seenKey.split(",") : []),
    [age, use, day, seenKey],
  );
}
