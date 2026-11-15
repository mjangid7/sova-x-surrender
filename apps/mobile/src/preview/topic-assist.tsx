import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, font, radius, space } from "@/lib/theme";
import { PARTNER } from "./content";
import { rewrite, tagsFor, temperatureOf, temperatureText } from "./cooling";
import { usePreview } from "./store";
import { Chip, Chips, PreviewNote, Tag } from "./ui";

/** Whether a draft should pause for the cooling-off step before it is sent. */
export function needsCooling(text: string): boolean {
  return temperatureOf(text) !== "calm";
}

/**
 * The cooling-off step (Buffer4Couples, Rezon, Bridge). Only the writer sees it: the raw draft
 * is held back and nothing reaches the partner until the writer picks the exact words.
 */
export function CoolingPanel(props: { draft: string; onSend(text: string): void; onEdit(): void }) {
  const [calmer, setCalmer] = useState(() => rewrite(props.draft));
  const temp = temperatureText[temperatureOf(props.draft)];
  const tags = tagsFor(props.draft);
  return (
    <Card>
      <Heading>Before this goes to {PARTNER}</Heading>
      <PreviewNote text="Preview" />
      <Small>🔒 Only you see this. Your draft hasn't been sent.</Small>
      <Text style={{ fontFamily: font.bodySemibold, color: temp.color }}>
        {temp.label} · {temp.detail}
      </Text>
      {tags.map((t) => (
        <View key={t.id} style={{ gap: 2 }}>
          <Tag text={t.label} />
          <Small>{t.why}</Small>
        </View>
      ))}
      <Small>A calmer way to say it (edit freely):</Small>
      <Text
        style={{
          fontFamily: font.body,
          fontSize: 15,
          lineHeight: 22,
          color: colors.text,
          backgroundColor: colors.alignedBackground,
          borderRadius: radius.md,
          padding: space.md,
        }}
        onPress={() => setCalmer(rewrite(props.draft))}
      >
        {calmer}
      </Text>
      <Button label="Send the calmer version" onPress={() => props.onSend(calmer)} />
      <Button label="Edit my words" variant="quiet" onPress={props.onEdit} />
      <Button label="Send mine anyway" variant="quiet" onPress={() => props.onSend(props.draft)} />
      {temperatureOf(props.draft) === "flooded" && (
        <Button
          label="Step out to the coach for 20 minutes"
          variant="quiet"
          onPress={() => router.push("/coach/calm")}
        />
      )}
    </Card>
  );
}

/** Pattern tags under the writer's own lines, and "what they may be feeling" under the partner's. */
export function LineAssist({
  author,
  text,
}: {
  author: "me" | "partner" | "mediator";
  text: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  if (author === "mediator") return null;
  if (author === "me") {
    const tags = tagsFor(text);
    if (!tags.length) return null;
    return (
      <View style={{ alignSelf: "flex-end", alignItems: "flex-end", gap: 4, maxWidth: "85%" }}>
        <View
          style={{ flexDirection: "row", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}
        >
          {tags.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              onPress={() => setOpen(open === t.id ? null : t.id)}
            >
              <Text
                style={{
                  fontFamily: font.bodySemibold,
                  fontSize: 12,
                  color: colors.surface,
                  backgroundColor: colors.primary,
                  borderRadius: radius.pill,
                  paddingHorizontal: space.sm,
                  paddingVertical: 2,
                  overflow: "hidden",
                }}
              >
                ⚑ {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {tags
          .filter((t) => t.id === open)
          .map((t) => (
            <Small key={t.id}>
              🔒 {t.why} {t.underneath}
            </Small>
          ))}
      </View>
    );
  }
  return (
    <View style={{ alignSelf: "flex-start", maxWidth: "85%" }}>
      {open ? (
        <Small>
          🔒 {PARTNER} may be feeling unseen more than angry. Underneath this is probably a need to
          matter and to be asked.
        </Small>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setOpen("feel")}>
          <Small>What might {PARTNER} be feeling? ›</Small>
        </Pressable>
      )}
    </View>
  );
}

/** Topic tools: the issue map, shared memory, a private step-out, and a voice session. */
export function TopicToolbar() {
  const items = [
    { label: "Issue map", href: "/us/issue-map" as const },
    { label: "What we've learned", href: "/us/memory" as const },
    { label: "Step out to the coach", href: "/coach" as const },
    { label: "Switch to voice", href: "/us/voice" as const },
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: space.sm }}
    >
      {items.map((i) => (
        <Chip key={i.label} label={i.label} onPress={() => router.push(i.href)} />
      ))}
    </ScrollView>
  );
}

/** After a topic: each partner rates it privately. Never a score of the relationship. */
export function TalkRating({ topicId }: { topicId: string }) {
  const { state, update } = usePreview();
  const rating = state.ratings[topicId];
  return (
    <View style={{ gap: space.xs }}>
      <Small>🔒 How did this conversation go, for you?</Small>
      <Chips>
        {["Worse", "Same", "Better"].map((label, i) => (
          <Chip
            key={label}
            label={label}
            selected={rating === i}
            onPress={() => update((s) => ({ ...s, ratings: { ...s.ratings, [topicId]: i } }))}
          />
        ))}
      </Chips>
      {rating !== undefined && (
        <Body muted>Thanks. Only you see your ratings, as a trend over time.</Body>
      )}
    </View>
  );
}

/** Attachments on an agreement: a budget, rota or schedule (BetweenUs' vault, kept safer). */
export function AgreementAttachments({ agreementId }: { agreementId: string }) {
  const { state, update } = usePreview();
  const files = state.attachments[agreementId] ?? [];
  return (
    <Card>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Heading>Attachments</Heading>
        <PreviewNote text="Preview" />
      </View>
      {files.length === 0 && (
        <Small>Add a budget, a rota or a schedule that goes with this agreement.</Small>
      )}
      {files.map((f) => (
        <Body key={f}>📎 {f}</Body>
      ))}
      <Button
        label="Attach a file"
        variant="quiet"
        onPress={() =>
          update((s) => ({
            ...s,
            attachments: {
              ...s.attachments,
              [agreementId]: [
                ...files,
                files.length ? `Schedule ${files.length + 1}.png` : "Weekly rota.png",
              ],
            },
          }))
        }
      />
    </Card>
  );
}
