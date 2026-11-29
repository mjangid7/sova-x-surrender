import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@/components/icons";
import {
  IconButton,
  Kicker,
  OptionCard,
  OptionGrid,
  Radar,
  Segmented,
  Serif,
  VoiceField,
} from "@/components/kit";
import { Button } from "@/components/ui";
import {
  archetypes,
  areas,
  attachmentChip,
  conflictChip,
  manual,
  moneyChip,
  oneThing,
  partnerProfile,
  profileFrom,
  questions,
  scaleLabels,
  type Answers,
} from "@/learn/questionnaire";
import { colors, font, space } from "@/lib/theme";
import { PARTNER } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { profileAsk } from "@/learn/ai-cache";
import { useAiAnswer } from "@/learn/use-ai-answer";
import { CoachRead } from "@/components/coach-read";
import { at } from "@/lib/at";

/**
 * The love profile: thirteen real moments, one at a time, then a picture of how you love
 * and how you and your partner see the relationship.
 */
export default function LoveProfile() {
  const { state, update } = usePreview();
  const [retake, setRetake] = useState(false);
  if (state.profile && !retake) return <Result onRetake={() => setRetake(true)} />;
  return (
    <Quiz
      initial={retake ? (state.profile?.answers ?? {}) : {}}
      onDone={(answers) => {
        update((s) => ({ ...s, profile: { answers, shared: s.profile?.shared ?? false } }));
        setRetake(false);
      }}
    />
  );
}

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace("/grow");
}

function Quiz({ initial, onDone }: { initial: Answers; onDone(a: Answers): void }) {
  const [answers, setAnswers] = useState<Answers>(initial);
  const [index, setIndex] = useState(0);
  const [own, setOwn] = useState<string | null>(null);
  const q = at(questions, index);
  const answer = answers[q.id];
  const last = index === questions.length - 1;
  const pick = (v: string | number) => setAnswers((a) => ({ ...a, [q.id]: v }));
  const next = () => {
    // An answer in their own words is kept beside the choice, for the coach to read.
    const merged = own?.trim() ? { ...answers, [`${q.id}_own`]: own.trim() } : answers;
    setAnswers(merged);
    setOwn(null);
    if (last) onDone(merged);
    else setIndex(index + 1);
  };
  const back = () => (index === 0 ? leave() : setIndex(index - 1));

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right", "bottom"]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space.md,
          paddingHorizontal: space.sm,
          paddingTop: space.sm,
        }}
      >
        <IconButton
          icon={index === 0 ? "close" : "back"}
          label={index === 0 ? "Close" : "Back"}
          onPress={back}
        />
        <View style={{ flex: 1, height: 6, borderRadius: 6, backgroundColor: colors.line }}>
          <View
            style={{
              width: `${((index + 1) / questions.length) * 100}%`,
              height: 6,
              borderRadius: 6,
              backgroundColor: colors.primary,
            }}
          />
        </View>
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 13,
            color: colors.textSecondary,
            paddingRight: space.md,
          }}
        >
          {index + 1} of {questions.length}
        </Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <View style={{ gap: space.sm }}>
          <Kicker
            color={
              q.kind === "pair" ? colors.rose : q.kind === "scale" ? colors.jade : colors.primary
            }
          >
            {q.topic}
            {q.kind === "pair"
              ? " · this or that"
              : q.kind === "scale"
                ? " · how true for you two?"
                : ""}
          </Kicker>
          <Serif size={25}>{q.text}</Serif>
        </View>

        {q.kind === "scenario" && (
          <>
            <OptionGrid>
              {q.options.map((o) => (
                <OptionCard
                  key={o.id}
                  label={o.label}
                  detail={o.detail}
                  icon={o.icon}
                  color={o.color}
                  selected={answer === o.id}
                  onPress={() => pick(o.id)}
                />
              ))}
            </OptionGrid>
            {own === null ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setOwn("")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  paddingVertical: space.sm,
                }}
              >
                <Icon name="mic" size={16} color={colors.primary} />
                <Text style={{ fontFamily: font.body, fontSize: 14, color: "#C9CFDA" }}>
                  None of these?{" "}
                  <Text style={{ fontFamily: font.bodySemibold, color: colors.primary }}>
                    Say it in your words
                  </Text>
                </Text>
              </Pressable>
            ) : (
              <VoiceField
                label="In your own words"
                value={own}
                onChangeText={setOwn}
                multiline
                placeholder="Speak or type. Your coach reads this, not your partner."
              />
            )}
          </>
        )}

        {q.kind === "pair" && (
          <View style={{ gap: 10 }}>
            <OptionCard
              tall
              label={q.options[0].label}
              detail={q.options[0].detail}
              icon={q.options[0].icon}
              color={q.options[0].color}
              selected={answer === q.options[0].id}
              onPress={() => pick(q.options[0].id)}
            />
            <View style={{ alignItems: "center", marginVertical: -26, zIndex: 2 }}>
              <View
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 23,
                  backgroundColor: colors.ground,
                  borderWidth: 2,
                  borderColor: colors.line,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{ fontFamily: font.heading, fontSize: 13, color: colors.textSecondary }}
                >
                  OR
                </Text>
              </View>
            </View>
            <OptionCard
              tall
              label={q.options[1].label}
              detail={q.options[1].detail}
              icon={q.options[1].icon}
              color={q.options[1].color}
              selected={answer === q.options[1].id}
              onPress={() => pick(q.options[1].id)}
            />
            <Text
              style={{
                fontFamily: font.body,
                fontSize: 13,
                color: colors.textSecondary,
                textAlign: "center",
              }}
            >
              Pick one. Both isn't an option, on purpose.
            </Text>
          </View>
        )}

        {q.kind === "scale" && (
          <View style={{ gap: space.sm }}>
            {scaleLabels.map((label, i) => {
              const on = answer === i;
              return (
                <Pressable
                  key={label}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => pick(i)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: space.md,
                    padding: space.md,
                    borderRadius: 18,
                    borderWidth: 2,
                    borderColor: on ? colors.jade : colors.surfaceRaised,
                    backgroundColor: on ? "#1E2836" : colors.surface,
                  }}
                >
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    {[0, 1, 2, 3, 4].map((d) => (
                      <View
                        key={d}
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 7,
                          backgroundColor: d <= i ? colors.jade : colors.line,
                        }}
                      />
                    ))}
                  </View>
                  <Text style={{ fontFamily: font.bodySemibold, fontSize: 16, color: colors.text }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
      <View style={{ padding: space.lg, gap: space.xs }}>
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 13,
            color: colors.textSecondary,
            textAlign: "center",
          }}
        >
          No right answers. {PARTNER} answers too, and you compare at the end.
        </Text>
        <Button
          label={last ? "See my profile" : "Next"}
          onPress={next}
          disabled={answer === undefined && !own?.trim()}
        />
      </View>
    </SafeAreaView>
  );
}

function Result({ onRetake }: { onRetake(): void }) {
  const { state, update } = usePreview();
  const [view, setView] = useState<"me" | "partner" | "both">("both");
  const answers = state.profile?.answers ?? {};
  const me = profileFrom(answers);
  const type = archetypes[me.language];
  const shared = !!state.profile?.shared;
  const chips = [attachmentChip[me.attachment], conflictChip[me.conflict], moneyChip[me.money]];
  const read = useAiAnswer(
    profileAsk({
      attachment: me.attachment,
      language: me.language,
      conflict: me.conflict,
      money: me.money,
    }),
  );
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right"]}
    >
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
      >
        <IconButton icon="back" label="Back" onPress={leave} />
        <View
          style={{
            borderRadius: 26,
            padding: space.xl,
            backgroundColor: "#2E2614",
            overflow: "hidden",
            gap: 6,
          }}
        >
          <View
            style={{
              position: "absolute",
              right: -30,
              top: -30,
              width: 140,
              height: 140,
              borderRadius: 70,
              backgroundColor: type.color,
              opacity: 0.18,
            }}
          />
          <Kicker color="#E9C85A">You are</Kicker>
          <Text style={{ fontFamily: font.heading, fontSize: 28, color: colors.text }}>
            {type.name}
          </Text>
          <Text style={{ fontFamily: font.serif, fontSize: 18, lineHeight: 25, color: "#F4E7BC" }}>
            {type.line}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: space.sm }}>
            {chips.map((c) => (
              <Text
                key={c}
                style={{
                  fontFamily: font.body,
                  fontSize: 13,
                  color: colors.text,
                  backgroundColor: "rgba(244,239,233,0.1)",
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  overflow: "hidden",
                }}
              >
                {c}
              </Text>
            ))}
          </View>
        </View>
        <CoachRead answer={read} />

        <Segmented<"me" | "partner" | "both">
          value={view}
          onChange={setView}
          options={[
            { id: "me", label: "You" },
            { id: "partner", label: PARTNER },
            { id: "both", label: "Together" },
          ]}
        />
        <Radar
          axes={areas}
          label={`How you and ${PARTNER} see five areas of your relationship`}
          series={[
            { values: me.areas, color: colors.gold, visible: view !== "partner" },
            { values: partnerProfile.areas, color: colors.rose, visible: view !== "me" },
          ]}
        />
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap: space.lg,
            marginTop: -space.md,
          }}
        >
          <Legend color={colors.gold} label="You" />
          <Legend color={colors.rose} label={`${PARTNER} (sample)`} />
        </View>

        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: space.lg,
            flexDirection: "row",
            gap: space.md,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: `${colors.jade}29`,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="target" size={20} color={colors.jade} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Kicker color={colors.jade}>One thing this week</Kicker>
            <Text
              style={{ fontFamily: font.body, fontSize: 15, lineHeight: 21, color: colors.text }}
            >
              {oneThing(me, partnerProfile, PARTNER)}
            </Text>
          </View>
        </View>

        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: space.lg,
            gap: space.sm,
          }}
        >
          <Kicker>How to love me</Kicker>
          {[manual[me.attachment], manual[me.language], manual[me.conflict]].map((line) => (
            <View key={line} style={{ flexDirection: "row", gap: space.sm }}>
              <Icon name="heart" size={16} color={colors.rose} />
              <Text
                style={{
                  flex: 1,
                  fontFamily: font.body,
                  fontSize: 15,
                  lineHeight: 21,
                  color: colors.text,
                }}
              >
                {line}
              </Text>
            </View>
          ))}
        </View>

        <Button
          label={shared ? `Shared with ${PARTNER}` : `Share “How to love me” with ${PARTNER}`}
          variant={shared ? "quiet" : "primary"}
          onPress={() =>
            update((s) => (s.profile ? { ...s, profile: { ...s.profile, shared: !shared } } : s))
          }
        />
        <Button label="Take it again" variant="quiet" onPress={onRetake} />
        <Button
          label="Read stories for this"
          variant="quiet"
          onPress={() => router.replace("/coach")}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
        {label}
      </Text>
    </View>
  );
}
