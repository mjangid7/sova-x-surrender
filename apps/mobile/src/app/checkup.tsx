import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { useCelebrate } from "@/components/celebrate";
import { Icon } from "@/components/icons";
import { Kicker, OptionCard, Serif } from "@/components/kit";
import { PageHero, Steps } from "@/components/page";
import { Button, Screen } from "@/components/ui";
import { checkupFor, results, toWork, type Answers, type AreaResult } from "@/learn/checkups";
import { checkupAsk } from "@/learn/ai-cache";
import { useAiAnswer } from "@/learn/use-ai-answer";
import { CoachRead } from "@/components/coach-read";
import { situationHelp } from "@/lib/situation";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

const tone = [
  { color: colors.rose, label: "Needs care" },
  { color: colors.gold, label: "Worth watching" },
  { color: colors.jade, label: "Going well" },
] as const;

/**
 * The monthly check-up for the member's situation: a few questions written for where they
 * are (single, engaged, divorced…), two everyone answers, then what's going well, what needs
 * care and what to do next. Private, on this device.
 */
export default function Checkup() {
  const { situation, look } = useLifeStage();
  const { state, update } = usePreview();
  const { celebrate } = useCelebrate();
  const questions = checkupFor(situation);
  const saved = state.checkups[situation];
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(saved ? questions.length : 0);
  const shown =
    step >= questions.length
      ? Object.keys(answers).length
        ? answers
        : (saved?.answers ?? {})
      : answers;
  const question = questions[step];
  // Saved results load from storage after the first render; show them once they arrive.
  const savedAt = saved?.at;
  useEffect(() => {
    if (savedAt) setStep((s) => (s === 0 ? questions.length : s));
  }, [savedAt, questions.length]);
  const finished = step >= questions.length && Object.keys(shown).length > 0;
  const read = useAiAnswer(finished ? checkupAsk(situation, shown) : null);

  function choose(score: number) {
    if (!question) return;
    const next = { ...answers, [question.id]: score };
    setAnswers(next);
    if (step + 1 < questions.length) return setStep(step + 1);
    update((s) => ({
      ...s,
      checkups: { ...s.checkups, [situation]: { at: today(), answers: next } },
    }));
    setStep(questions.length);
    const care = toWork(results(situation, next)).length;
    celebrate({
      title: "Check-up done",
      line: care
        ? `${care} area${care === 1 ? "" : "s"} to look after. Start with the first one.`
        : "Everything looks steady. Keep doing what you're doing.",
      icon: "check",
    });
  }

  if (question && step < questions.length)
    return (
      <Screen>
        <Steps
          current={step + 1}
          total={questions.length}
          label={`Check-up · ${step + 1} of ${questions.length}`}
        />
        <Kicker color={look.accent}>{question.area}</Kicker>
        <Serif size={24}>{question.text}</Serif>
        <View style={{ gap: 10 }}>
          {question.options.map((o) => (
            <OptionCard
              key={o.label}
              wide
              label={o.label}
              color={tone[o.score].color}
              selected={answers[question.id] === o.score}
              onPress={() => choose(o.score)}
            />
          ))}
        </View>
        {step > 0 && <Button label="Back" variant="quiet" onPress={() => setStep(step - 1)} />}
      </Screen>
    );

  const list = results(situation, shown);
  const work = toWork(list);
  const help = situationHelp[situation] ?? [];
  return (
    <Screen>
      <PageHero
        kicker={`Monthly check-up${saved ? ` · ${saved.at}` : ""}`}
        title={work.length ? "Here's where to focus" : "You're in a steady place"}
        intro="Only you see this, and it's never a score."
        who="private"
        icon="check"
        color={look.accent}
      />

      <CoachRead answer={read} />

      {work.slice(0, 2).map((r) => (
        <NextStep key={r.question.id} result={r} />
      ))}

      <View
        style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 10 }}
      >
        <Kicker color={look.accent2}>All areas</Kicker>
        {list.map((r) => (
          <View key={r.question.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: tone[r.score as 0 | 1 | 2].color,
              }}
            />
            <Text
              style={{ flex: 1, fontFamily: font.bodySemibold, fontSize: 14, color: colors.text }}
            >
              {r.question.area}
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
              {tone[r.score as 0 | 1 | 2].label}
            </Text>
          </View>
        ))}
      </View>

      {help.length > 0 && (
        <View style={{ gap: 8 }}>
          <Kicker color={colors.rose}>Help beyond the app</Kicker>
          {help.map((h) => (
            <Pressable
              key={h.label}
              accessibilityRole="button"
              accessibilityLabel={`${h.label}. ${h.detail}${h.number ? `. Call ${h.number}` : ""}`}
              onPress={() =>
                h.href
                  ? router.push(h.href)
                  : h.number
                    ? void Linking.openURL(`tel:${h.number}`)
                    : undefined
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: space.md,
                backgroundColor: colors.surface,
                borderRadius: 18,
                padding: space.md,
              }}
            >
              <Icon name={h.number ? "shield" : "people"} size={20} color={colors.rose} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
                  {h.number ? `${h.label} · ${h.number}` : h.label}
                </Text>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
                  {h.detail}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      <Button
        label="Take it again"
        variant="quiet"
        onPress={() => {
          setAnswers({});
          setStep(0);
        }}
      />
    </Screen>
  );
}

function NextStep({ result }: { result: AreaResult }) {
  const t = tone[result.score as 0 | 1 | 2];
  const q = result.question;
  const next = q.next;
  return (
    <View
      style={{
        backgroundColor: `${t.color}14`,
        borderRadius: 22,
        padding: space.lg,
        gap: space.sm,
        borderWidth: 1,
        borderColor: `${t.color}55`,
      }}
    >
      <Kicker color={t.color}>{`${q.area} · ${t.label}`}</Kicker>
      <Text
        style={{ fontFamily: font.headingBold, fontSize: 17, lineHeight: 24, color: colors.text }}
      >
        {q.advice}
      </Text>
      {next && <Button label={next.label} variant="quiet" onPress={() => router.push(next.href)} />}
    </View>
  );
}
