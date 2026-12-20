import { router, type Href } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { useCelebrate } from "@/components/celebrate";
import { Icon, type IconName } from "@/components/icons";
import { Kicker } from "@/components/kit";
import { Button, Field } from "@/components/ui";
import { growthLesson } from "@/learn/growth";
import { needInfo, type NeedId } from "@/learn/insight";
import { useInsight } from "@/learn/use-insight";
import { useLook } from "@/lib/look-context";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

/**
 * "Picked for you": what the coach chose today from the member's check-ins and answers.
 * The card looks the same for everyone; only what's inside changes.
 */
export function PickedForYou({ compact, inPlan }: { compact?: boolean; inPlan?: boolean }) {
  const look = useLook();
  const { on, plan, reading } = useInsight();
  const [why, setWhy] = useState(false);
  if (!on || !plan.focus) return null;
  if (plan.crisis) return <SupportNow />;
  const lesson = plan.lessonId ? growthLesson(plan.lessonId) : undefined;
  const rows: { icon: IconName; kicker: string; title: string; onPress(): void }[] = [];
  if (plan.tool)
    rows.push({
      icon: plan.tool.icon as IconName,
      kicker: "Right now",
      title: plan.tool.label,
      onPress: () => router.push((plan.tool?.href ?? "/coach") as Href),
    });
  if (plan.story)
    rows.push({
      icon: "play",
      kicker: "Story",
      title: plan.story.title,
      onPress: () => router.push({ pathname: "/story/[id]", params: { id: plan.story?.id ?? "" } }),
    });
  if (lesson)
    rows.push({
      icon: "sprout",
      kicker: "Lesson",
      title: lesson.title,
      onPress: () => router.push({ pathname: "/growth/[id]", params: { id: lesson.id } }),
    });
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 24,
        padding: space.lg,
        gap: space.sm,
        borderWidth: 1.5,
        borderColor: `${look.accent}55`,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="sparkle" size={16} color={look.accent} />
        <Kicker color={look.accent}>Picked for you</Kicker>
      </View>
      {plan.opener && (
        <Text style={{ fontFamily: font.serif, fontSize: 18, lineHeight: 25, color: colors.text }}>
          {plan.opener}
        </Text>
      )}
      {rows.slice(0, compact ? 2 : 3).map((r) => (
        <Pressable
          key={r.kicker + r.title}
          accessibilityRole="button"
          accessibilityLabel={`${r.kicker}: ${r.title}`}
          onPress={r.onPress}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: space.md,
            backgroundColor: colors.surfaceRaised,
            borderRadius: 16,
            padding: space.md,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Icon name={r.icon} size={18} color={look.accent} />
          <View style={{ flex: 1 }}>
            <Text
              style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.textSecondary }}
            >
              {r.kicker}
            </Text>
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
              {r.title}
            </Text>
          </View>
          <Icon name="chevron" size={16} color={colors.textSecondary} />
        </Pressable>
      ))}
      {plan.quick && (
        <QuickCheck need={plan.quick.need} text={plan.quick.text} options={plan.quick.options} />
      )}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Pressable accessibilityRole="button" onPress={() => setWhy(!why)} hitSlop={8}>
          <Text
            style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.textSecondary }}
          >
            {why ? "Hide why" : "Why am I seeing this?"}
          </Text>
        </Pressable>
        {!inPlan && (
          <Pressable accessibilityRole="button" onPress={() => router.push("/for-you")} hitSlop={8}>
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: look.accent }}>
              Your plan
            </Text>
          </Pressable>
        )}
      </View>
      {why && (
        <Why needs={reading.needs.slice(0, 2).map((n) => ({ id: n.id, evidence: n.evidence }))} />
      )}
    </View>
  );
}

/** The private reasons behind a pick, in plain words. Never a label or diagnosis. */
export function Why({ needs }: { needs: { id: NeedId; evidence: string[] }[] }) {
  return (
    <View style={{ gap: 4, paddingTop: 4 }}>
      {needs.map((n) => (
        <View key={n.id} style={{ gap: 2 }}>
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.text }}>
            {needInfo[n.id].plain}
          </Text>
          {n.evidence.map((e) => (
            <Text
              key={e}
              style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}
            >
              {`• ${e}`}
            </Text>
          ))}
        </View>
      ))}
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: "#8D97A8" }}>
        Only you see this. You can pause it or make the coach forget in Settings.
      </Text>
    </View>
  );
}

/** A one-tap question the coach asks to see whether things are easing. */
export function QuickCheck(props: {
  need: NeedId;
  text: string;
  options: [string, string, string];
}) {
  const look = useLook();
  const { state, update } = usePreview();
  const { toast } = useCelebrate();
  const day = today();
  const done = state.quickChecks.find((q) => q.day === day && q.need === props.need);
  return (
    <View style={{ gap: 8, paddingTop: 4 }}>
      <Text style={{ fontFamily: font.bodySemibold, fontSize: 14, color: colors.text }}>
        {props.text}
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {props.options.map((label, i) => {
          const score = 2 - i;
          const on = done?.score === score;
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                update((s) => ({
                  ...s,
                  quickChecks: [
                    ...s.quickChecks.filter((q) => !(q.day === day && q.need === props.need)),
                    { day, need: props.need, score },
                  ],
                }));
                toast("Thanks, noted");
              }}
              style={{
                flex: 1,
                minHeight: 40,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1.5,
                borderColor: on ? look.accent : colors.line,
                backgroundColor: on ? `${look.accent}22` : "transparent",
              }}
            >
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.text }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A question the coach wrote from the member's own words, answered right here. */
export function FollowUp({ id, text }: { id: string; text: string }) {
  const look = useLook();
  const { state, update } = usePreview();
  const { toast } = useCelebrate();
  const saved = state.followUpAnswers[id]?.text;
  const [answer, setAnswer] = useState(saved ?? "");
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: space.lg,
        gap: space.sm,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Icon name="sparkle" size={14} color={look.accent} />
        <Kicker color={look.accent}>Written for you</Kicker>
      </View>
      <Text style={{ fontFamily: font.serif, fontSize: 18, lineHeight: 25, color: colors.text }}>
        {text}
      </Text>
      <Field
        label="Your answer (only you see it)"
        value={answer}
        onChangeText={setAnswer}
        multiline
        maxLength={800}
      />
      <Button
        label={saved && saved === answer.trim() ? "Saved" : "Save"}
        variant="quiet"
        disabled={!answer.trim() || saved === answer.trim()}
        onPress={() => {
          update((s) => ({
            ...s,
            followUpAnswers: { ...s.followUpAnswers, [id]: { text: answer.trim(), at: today() } },
          }));
          toast("Saved. Your coach will use it to help.");
        }}
      />
    </View>
  );
}

/** Shown first, instead of picks, when something written sounds like a crisis. */
export function SupportNow() {
  const lines = [
    { label: "Tele-MANAS", detail: "Free, any time, many languages", number: "14416" },
    { label: "Emergency", detail: "If you are in danger right now", number: "112" },
  ];
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 24,
        padding: space.lg,
        gap: space.sm,
        borderWidth: 1.5,
        borderColor: colors.rose,
      }}
    >
      <Kicker color={colors.rose}>You're not alone</Kicker>
      <Text style={{ fontFamily: font.serif, fontSize: 19, lineHeight: 26, color: colors.text }}>
        {needInfo.crisis.opener}
      </Text>
      {lines.map((l) => (
        <Pressable
          key={l.number}
          accessibilityRole="button"
          accessibilityLabel={`Call ${l.label}, ${l.number}`}
          onPress={() => void Linking.openURL(`tel:${l.number}`)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: space.md,
            backgroundColor: colors.surfaceRaised,
            borderRadius: 16,
            padding: space.md,
          }}
        >
          <Icon name="shield" size={18} color={colors.rose} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
              {`${l.label} · ${l.number}`}
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
              {l.detail}
            </Text>
          </View>
        </Pressable>
      ))}
      <Button
        label="Talk to Coach now"
        icon="chat"
        variant="quiet"
        onPress={() => router.push("/coach?mode=talk")}
      />
    </View>
  );
}
