import { router } from "expo-router";
import { Text, View } from "react-native";
import type { Messages } from "@surrender/shared";
import type { UsError } from "@/lib/api";
import { colors, font, radius, space } from "@/lib/theme";
import { Button, Small } from "./ui";
import { Icon } from "@/components/icons";

/** "You both see this", on every shared screen, the counterpart of PrivateBadge. */
export function SharedBadge({ label }: { label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Icon name="people" size={15} color={colors.textSecondary} />
      <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.textSecondary }}>
        {label}
      </Text>
    </View>
  );
}

/** Words for an error from the us function. */
export function usErrorText(m: Messages, error: UsError | undefined): string {
  if (!error) return m.us.tryAgain;
  if (error.error === "plan_required" && error.limit) return m.us.plan.limits[error.limit];
  if (error.error === "not_your_turn") return m.us.topic.notYourTurn;
  if (error.error === "already_sent_today") return m.us.space.sentToday;
  if (error.error === "already_paired") return m.us.invite.alreadyPaired;
  if (error.error === "restricted") return m.us.errors.restricted;
  if (error.error === "topic_not_open" || error.error === "completed")
    return m.us.errors.topicNotOpen;
  if (error.error === "no_partner") return m.us.errors.noPartner;
  if (error.error === "waiting_for_partner") return m.us.errors.waitingForPartner;
  if (error.error === "already_answered") return m.us.errors.alreadyAnswered;
  return m.us.tryAgain;
}

/** When a shared screen could not load: say so, and offer to try again. */
export function LoadFailed({ m, onRetry }: { m: Messages; onRetry: () => void }) {
  return (
    <View style={{ gap: space.sm, paddingVertical: space.lg }}>
      <Small>{m.us.loadFailed}</Small>
      <Button label={m.us.reload} variant="quiet" onPress={onRetry} />
    </View>
  );
}

/** Shown when a free limit is reached: the reason, and the way to the couple plan. */
export function PlanPrompt({ m, error }: { m: Messages; error: UsError | null }) {
  if (error?.error !== "plan_required") return null;
  return (
    <View
      style={{
        gap: space.sm,
        padding: space.lg,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
      }}
    >
      <Small>{usErrorText(m, error)}</Small>
      <Button label={m.us.plan.seePlan} variant="quiet" onPress={() => router.push("/us/plan")} />
    </View>
  );
}

/** A chat line in a shared conversation: mine on the right, the mediator set apart. */
export function SharedLine(props: {
  author: "me" | "partner" | "mediator";
  who: string;
  text: string;
  live?: boolean;
}) {
  const mine = props.author === "me";
  const mediator = props.author === "mediator";
  return (
    <View
      accessible
      accessibilityLabel={`${props.who}: ${props.text}`}
      accessibilityLiveRegion={props.live ? "polite" : "none"}
      style={{
        alignSelf: mediator ? "stretch" : mine ? "flex-end" : "flex-start",
        maxWidth: mediator ? "100%" : "85%",
        backgroundColor: mine ? colors.primary : colors.surface,
        borderRadius: radius.lg,
        borderWidth: mediator ? 1 : 0,
        borderColor: colors.textSecondary,
        padding: space.lg,
        gap: space.xs,
      }}
    >
      {!mine && (
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.textSecondary }}>
          {props.who}
        </Text>
      )}
      <Text
        style={{
          fontFamily: font.body,
          fontSize: 16,
          lineHeight: 23,
          color: mine ? colors.surface : colors.text,
        }}
      >
        {props.text}
      </Text>
    </View>
  );
}
