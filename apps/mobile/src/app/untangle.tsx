import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { engine, forYou, situationStage } from "@surrender/shared/engine";
import { useCelebrate } from "@/components/celebrate";
import { CoachRead } from "@/components/coach-read";
import { Icon } from "@/components/icons";
import { Kicker, OptionCard, Serif } from "@/components/kit";
import { PageHero, Steps } from "@/components/page";
import { GuideRow, StoryRow } from "@/components/stage-feed";
import { Button, Screen } from "@/components/ui";
import { untangleAsk } from "@/learn/ai-cache";
import {
  kindInfo,
  kinds,
  pathInfo,
  untangle,
  untangleQuestions,
  type Kind,
} from "@/learn/untangle";
import { useAiAnswer } from "@/learn/use-ai-answer";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

const tone = { jade: colors.jade, gold: colors.gold, rose: colors.rose } as const;

/**
 * Untangle it: what kind of complicated, eight questions on what's really happening, then
 * a clear path with what to say, by when, and the stories and guides that fit.
 */
export default function Untangle() {
  const { look, age, kids } = useLifeStage();
  const { state, update } = usePreview();
  const { celebrate } = useCelebrate();
  const saved = state.untangle;
  const [kind, setKind] = useState<Kind | null>(saved?.kind ?? null);
  const [answers, setAnswers] = useState<Record<string, number>>(saved?.answers ?? {});
  const [step, setStep] = useState(saved ? untangleQuestions.length + 1 : 0);
  // Saved results load after the first render; show them when they arrive.
  const savedAt = saved?.at;
  useEffect(() => {
    if (!saved) return;
    setKind(saved.kind);
    setAnswers(saved.answers);
    setStep((s) => (s === 0 ? untangleQuestions.length + 1 : s));
    // Only when a saved result first appears.
  }, [savedAt]);
  const done = step > untangleQuestions.length && kind;
  const read = useAiAnswer(done && kind ? untangleAsk(kind, answers) : null);

  if (step === 0 || !kind)
    return (
      <Screen>
        <PageHero
          kicker="Untangle it"
          title="What's complicated?"
          intro="Two minutes. You'll see what's working, what isn't, and a clear next step. You decide; this just makes the picture clearer."
          who="private"
          icon="compass"
          color={look.accent}
        />
        <View style={{ gap: 10 }}>
          {kinds.map((k) => (
            <OptionCard
              key={k}
              wide
              label={kindInfo[k].label}
              detail={kindInfo[k].detail}
              icon={kindInfo[k].icon}
              selected={kind === k}
              onPress={() => {
                setKind(k);
                setAnswers({});
                setStep(1);
              }}
            />
          ))}
        </View>
      </Screen>
    );

  const q = untangleQuestions[step - 1];
  if (q && step <= untangleQuestions.length)
    return (
      <Screen>
        <Steps
          current={step}
          total={untangleQuestions.length}
          label={`Untangle it · ${step} of ${untangleQuestions.length}`}
        />
        <Kicker color={look.accent}>{q.area}</Kicker>
        <Serif size={24}>{q.text}</Serif>
        <View style={{ gap: 10 }}>
          {q.options.map((label, i) => (
            <OptionCard
              key={label}
              wide
              label={label}
              selected={answers[q.id] === 2 - i}
              onPress={() => {
                const next = { ...answers, [q.id]: 2 - i };
                setAnswers(next);
                if (step < untangleQuestions.length) return setStep(step + 1);
                update((s) => ({ ...s, untangle: { at: today(), kind, answers: next } }));
                setStep(step + 1);
                celebrate({
                  title: "That took courage",
                  line: "Looking clearly at something complicated is the hard part. Here's what it shows.",
                  icon: "compass",
                });
              }}
            />
          ))}
        </View>
        <Button label="Back" variant="quiet" onPress={() => setStep(step - 1)} />
      </Screen>
    );

  const r = untangle(kind, answers, today());
  const path = pathInfo[r.path];
  const color = tone[path.color];
  // Content written for complicated relationships, whatever the profile says today.
  const who = { situation: "complicated" as const, kids };
  const topic = kindInfo[kind].topic;
  const fits = <T extends { topic: string; situations?: readonly string[] | undefined }>(
    list: T[],
  ) =>
    list.filter((i) => i.topic === topic && i.situations?.includes("complicated")).length
      ? list.filter((i) => i.topic === topic && i.situations?.includes("complicated"))
      : list.filter((i) => i.situations?.includes("complicated"));
  const stories = fits(forYou(engine.stories, age, situationStage.complicated, who)).slice(0, 2);
  const guides = fits(forYou(engine.guides, age, situationStage.complicated, who)).slice(0, 2);
  const by = new Date(`${r.decideBy}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
  });

  return (
    <Screen>
      <PageHero
        kicker={`Untangle it · ${kindInfo[kind].label}`}
        title={path.title}
        intro={path.line}
        who="private"
        icon="compass"
        color={color}
      />

      <CoachRead answer={read} />

      {r.redFlag && (
        <View
          style={{
            backgroundColor: `${colors.rose}14`,
            borderRadius: 22,
            padding: space.lg,
            gap: 6,
            borderWidth: 1,
            borderColor: `${colors.rose}66`,
          }}
        >
          <Kicker color={colors.rose}>Worth taking seriously</Kicker>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.text }}>
            {r.warnings[0]}
          </Text>
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 13,
              lineHeight: 19,
              color: colors.textSecondary,
            }}
          >
            If you ever feel unsafe, call 112 for emergencies. Tele-MANAS on 14416 is free and open
            day and night, and women can also call the Women Helpline on 181.
          </Text>
        </View>
      )}

      {r.strengths.length > 0 && (
        <List title="What's working" color={colors.jade} icon="check" items={r.strengths} />
      )}
      {r.warnings.length > 0 && (
        <List title="What's weighing on it" color={colors.gold} icon="scale" items={r.warnings} />
      )}

      <View
        style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 8 }}
      >
        <Kicker color={look.accent}>{`Your next steps · decide by ${by}`}</Kicker>
        {r.steps.map((s, i) => (
          <View key={s} style={{ flexDirection: "row", gap: 10 }}>
            <Text style={{ fontFamily: font.heading, fontSize: 15, color: look.accent }}>
              {i + 1}
            </Text>
            <Text
              style={{
                flex: 1,
                fontFamily: font.body,
                fontSize: 15,
                lineHeight: 21,
                color: colors.text,
              }}
            >
              {s}
            </Text>
          </View>
        ))}
      </View>

      <View
        style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 6 }}
      >
        <Kicker color={colors.rose}>Words you could use</Kicker>
        <Serif size={19}>{`“${r.say}”`}</Serif>
      </View>

      {(stories.length > 0 || guides.length > 0) && <Kicker color={look.accent2}>Read next</Kicker>}
      {stories.map((s) => (
        <StoryRow key={s.id} story={s} look={look} read={state.storiesRead.includes(s.id)} />
      ))}
      {guides.map((g) => (
        <GuideRow key={g.id} guide={g} look={look} />
      ))}

      <Button
        label="Talk it through with Coach"
        icon="chat"
        onPress={() => router.push("/coach?mode=talk")}
      />
      <Button
        label="Answer again"
        variant="quiet"
        onPress={() => {
          setAnswers({});
          setKind(null);
          setStep(0);
        }}
      />
    </Screen>
  );
}

function List(props: { title: string; color: string; icon: "check" | "scale"; items: string[] }) {
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 8 }}>
      <Kicker color={props.color}>{props.title}</Kicker>
      {props.items.map((t) => (
        <View key={t} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
          <Icon name={props.icon} size={16} color={props.color} />
          <Text
            style={{
              flex: 1,
              fontFamily: font.body,
              fontSize: 14,
              lineHeight: 20,
              color: colors.text,
            }}
          >
            {t}
          </Text>
        </View>
      ))}
    </View>
  );
}
