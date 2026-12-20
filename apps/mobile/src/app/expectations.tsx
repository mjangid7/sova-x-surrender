import { PageHero, Steps } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { expectationAreas, format, type ExpectationArea } from "@surrender/shared";
import {
  Body,
  Button,
  Card,
  Choice,
  ErrorText,
  Field,
  Heading,
  Screen,
  Small,
} from "@/components/ui";
import { type IconName } from "@/components/icons";
import { Kicker, OptionCard, Serif } from "@/components/kit";
import { useApi, type ExpectationAnswerData } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { keys, useExpectations } from "@/lib/queries";

const LEAD_STANCES = ["i_lead", "partner_leads", "shared"] as const;
const FEELINGS = ["space_first", "talk_now", "reassurance"] as const;
type LeadArea = Exclude<ExpectationArea, "emotional_needs">;
const stanceIcons: Record<(typeof LEAD_STANCES)[number], IconName> = {
  i_lead: "compass",
  partner_leads: "heart",
  shared: "people",
};

/**
 * The expectations profile: seven areas, one at a time. Every answer is saved as soon as
 * it is given, so a member can stop and resume, and edit any answer later.
 */
export default function Expectations() {
  const { m } = useI18n();
  const t = m.me.expectations;
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: answers } = useExpectations();
  const [area, setArea] = useState<ExpectationArea | null | undefined>(undefined);
  const [draft, setDraft] = useState<ExpectationAnswerData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answered = new Map((answers ?? []).map((a) => [a.area, a]));

  // Start at the first unanswered area; null shows the summary.
  useEffect(() => {
    if (answers && area === undefined)
      setArea(expectationAreas.find((a) => !answered.has(a)) ?? null);
  }, [answers, area, answered]);

  useEffect(() => {
    if (!area) return setDraft(null);
    const existing = answered.get(area);
    setDraft(
      existing ?? {
        area,
        stance: area === "emotional_needs" ? "described" : "shared",
        non_negotiable: false,
        note: null,
      },
    );
  }, [area]);

  async function save() {
    if (!api || !draft) return;
    if (draft.area === "emotional_needs" && !draft.note?.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.saveExpectation({ ...draft, note: draft.note?.trim() || null });
      await queryClient.invalidateQueries({ queryKey: keys.expectations });
      const index = expectationAreas.indexOf(draft.area);
      const nextArea = expectationAreas.slice(index + 1).find((a) => !answered.has(a));
      setArea(nextArea ?? null);
    } catch {
      setError(m.me.tryAgain);
    } finally {
      setBusy(false);
    }
  }

  if (area === undefined || !answers) return <Screen>{null}</Screen>;

  if (area === null || !draft) {
    return (
      <Screen>
        <PageHero title={t.title} who="private" />
        <Small>{format(t.progress, { done: answered.size })}</Small>
        {expectationAreas.map((a) => {
          const answer = answered.get(a);
          const summary = !answer
            ? "—"
            : answer.stance === "described"
              ? (answer.note ?? "")
              : m.quiz.choices[answer.stance as (typeof LEAD_STANCES)[number]].label;
          return (
            <Card key={a}>
              <Heading>{m.quiz.areas[a]}</Heading>
              <Body muted>
                {summary}
                {answer?.non_negotiable ? ` · ${m.quiz.nonNegotiable}` : ""}
              </Body>
              <Button
                label={answer ? t.edit : m.me.next}
                variant="quiet"
                onPress={() => setArea(a)}
              />
            </Card>
          );
        })}
        <Button label={t.done} onPress={() => router.back()} />
      </Screen>
    );
  }

  const isDescribed = draft.area === "emotional_needs";
  return (
    <Screen>
      <Steps
        current={expectationAreas.indexOf(draft.area) + 1}
        total={7}
        label={format(m.me.step, { current: expectationAreas.indexOf(draft.area) + 1, total: 7 })}
      />
      <Kicker>{m.quiz.areas[draft.area]}</Kicker>
      <Serif size={26}>{m.quiz.scenarios[draft.area]}</Serif>
      <Small>{m.quiz.questions[draft.area]}</Small>
      {isDescribed ? (
        <>
          <Small>{t.describeHint}</Small>
          {FEELINGS.map((f) => (
            <Choice
              key={f}
              label={m.quiz.choices[f].label}
              detail={m.quiz.choices[f].detail}
              selected={draft.note === m.quiz.choices[f].detail}
              onPress={() => setDraft({ ...draft, note: m.quiz.choices[f].detail })}
            />
          ))}
          <Field
            label={t.describe}
            value={draft.note ?? ""}
            onChangeText={(note) => setDraft({ ...draft, note })}
            multiline
            maxLength={1000}
            style={{ minHeight: 96, textAlignVertical: "top", paddingTop: 12 }}
          />
        </>
      ) : (
        <>
          {LEAD_STANCES.map((s) => (
            <OptionCard
              key={s}
              wide
              icon={stanceIcons[s]}
              label={m.quiz.scenarioChoices[draft.area as LeadArea][s]}
              detail={m.quiz.choices[s].label}
              selected={draft.stance === s}
              onPress={() => setDraft({ ...draft, stance: s })}
            />
          ))}
          <Field
            label={t.noteLabel}
            value={draft.note ?? ""}
            onChangeText={(note) => setDraft({ ...draft, note })}
            multiline
            maxLength={1000}
          />
        </>
      )}
      <Choice
        kind="checkbox"
        label={m.quiz.nonNegotiable}
        detail={m.quiz.nonNegotiableHint}
        selected={draft.non_negotiable}
        onPress={() => setDraft({ ...draft, non_negotiable: !draft.non_negotiable })}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <View style={{ flex: 1 }} />
      <Button
        label={m.me.save}
        onPress={() => void save()}
        busy={busy}
        disabled={isDescribed && !draft.note?.trim()}
      />
      <Button label={m.me.back} variant="quiet" onPress={() => setArea(null)} />
    </Screen>
  );
}
