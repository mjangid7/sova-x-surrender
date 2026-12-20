import { useMemo } from "react";
import { engine, forYou } from "@surrender/shared/engine";
import { useCheckins } from "@/lib/queries";
import { useLifeStage } from "@/lib/stage";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { rulesModel, type Plan, type Reading, type Signal } from "./insight";
import { lessonsFor } from "./personal";
import type { Guide, Story } from "@surrender/shared/engine";

export interface Insight {
  /** False when the member paused AI help. */
  on: boolean;
  reading: Reading;
  plan: Plan<Story, Guide>;
  signals: Signal[];
}

const empty: Reading = { needs: [], mentioned: {} };

/**
 * Everything the member has told us, read into needs and a plan for today. Runs on the
 * device with the rules model until the server model is ready; the screens don't change.
 */
export function useInsight(): Insight {
  const { state } = usePreview();
  const { data: checkins } = useCheckins();
  const { me, age, stage, situation, kids } = useLifeStage();
  const day = today();

  const signals = useMemo(() => {
    const out: Signal[] = [];
    for (const c of checkins?.checkins ?? [])
      out.push({ day: c.day, source: "checkin", mood: c.mood, text: c.note });
    for (const [sit, up] of Object.entries(state.checkups))
      if (up && sit === situation)
        for (const [question, score] of Object.entries(up.answers))
          out.push({ day: up.at, source: "checkup", question, score });
    if (state.untangle)
      for (const [question, score] of Object.entries(state.untangle.answers))
        out.push({ day: state.untangle.at, source: "checkup", question, score });
    for (const r of Object.values(state.reflections))
      out.push({ day: r.at.slice(0, 10), source: "answer", text: r.text });
    for (const n of Object.values(state.growthNotes))
      out.push({ day: n.at.slice(0, 10), source: "answer", text: n.text });
    for (const a of Object.values(state.followUpAnswers))
      out.push({ day: a.at.slice(0, 10), source: "answer", text: a.text });
    for (const q of state.quickChecks)
      out.push({ day: q.day, source: "quick", need: q.need, score: q.score });
    const from = state.aiForgotAt;
    return from ? out.filter((s) => s.day > from) : out;
  }, [
    checkins,
    state.checkups,
    state.reflections,
    state.growthNotes,
    state.followUpAnswers,
    state.quickChecks,
    state.aiForgotAt,
    state.untangle,
    situation,
  ]);

  return useMemo(() => {
    const reading = state.aiPaused ? empty : rulesModel.read(signals, day);
    const who = { situation, kids };
    const lessons = lessonsFor(me);
    const result = rulesModel.plan({
      reading,
      day,
      stories: forYou(engine.stories, age, stage, who),
      guides: forYou(engine.guides, age, stage, who),
      lessonIds: [...lessons.mine, ...lessons.everyone].map((l) => l.id),
      seen: state.storiesRead,
    });
    return { on: !state.aiPaused, reading, plan: result, signals };
    // `me` is rebuilt every render; its parts are the real dependencies.
  }, [signals, day, age, stage, situation, kids, me.gender, state.aiPaused, state.storiesRead]);
}
