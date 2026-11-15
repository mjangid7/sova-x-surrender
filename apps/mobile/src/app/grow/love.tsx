import { useState } from "react";
import { View } from "react-native";
import { Body, Button, Card, Choice, Heading, Small } from "@/components/ui";
import { colors, space } from "@/lib/theme";
import {
  PARTNER,
  attachmentNames,
  conflictNames,
  loveLanguages,
  loveQuestions,
  manualLines,
  partnerLove,
  profileOf,
} from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Callout, PreviewScreen, Tag } from "@/preview/ui";

/**
 * The love profile (LoveType): attachment, love language and conflict style in one, a
 * personal manual, and a comparison with a partner that uses no scores.
 */
export default function Love() {
  const { state, update } = usePreview();
  const [answers, setAnswers] = useState<string[]>([]);
  const [view, setView] = useState<"profile" | "manual" | "compare">("profile");

  if (!state.love) {
    const q = loveQuestions[answers.length];
    if (!q) {
      return (
        <PreviewScreen title="Your love profile" who="private">
          <Button
            label="See my profile"
            onPress={() => update((s) => ({ ...s, love: { answers, shared: false } }))}
          />
        </PreviewScreen>
      );
    }
    return (
      <PreviewScreen
        title="Your love profile"
        who="private"
        intro={`Question ${answers.length + 1} of ${loveQuestions.length} · about three minutes`}
      >
        <Heading>{q.text}</Heading>
        {q.options.map((o) => (
          <Choice
            key={o.label}
            label={o.label}
            selected={false}
            onPress={() => setAnswers((a) => [...a, o.value])}
          />
        ))}
        {answers.length > 0 && (
          <Button label="Back" variant="quiet" onPress={() => setAnswers((a) => a.slice(0, -1))} />
        )}
      </PreviewScreen>
    );
  }

  const me = profileOf(state.love.answers);
  const name = `${attachmentNames[me.attachment]}, shown through ${loveLanguages[me.language]?.toLowerCase()}`;
  return (
    <PreviewScreen title="Your love profile" who={state.love.shared ? "shared" : "private"}>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {(["profile", "manual", "compare"] as const).map((v) => (
          <View key={v} style={{ flex: 1 }}>
            <Button
              label={v === "profile" ? "Profile" : v === "manual" ? "Manual" : "With " + PARTNER}
              variant={view === v ? "primary" : "quiet"}
              onPress={() => setView(v)}
            />
          </View>
        ))}
      </View>
      {view === "profile" && (
        <>
          <Card>
            <Small>You are</Small>
            <Heading>{name}</Heading>
            <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
              <Tag text={`Attachment: ${attachmentNames[me.attachment]}`} tone="aligned" />
              <Tag text={`Love language: ${loveLanguages[me.language]}`} tone="aligned" />
              <Tag text={`In conflict: ${conflictNames[me.conflict]}`} tone="aligned" />
            </View>
          </Card>
          <Small>This is a mirror, not a diagnosis. People change, and so do profiles.</Small>
          <Button
            label="Take it again"
            variant="quiet"
            onPress={() => update((s) => ({ ...s, love: null }))}
          />
        </>
      )}
      {view === "manual" && (
        <Card>
          <Heading>How to love me</Heading>
          {[
            ...(manualLines[me.attachment] ?? []),
            ...(manualLines[me.language] ?? []),
            ...(manualLines[me.conflict] ?? []),
          ].map((l) => (
            <Body key={l}>• {l}</Body>
          ))}
          <Button
            label={state.love.shared ? `Shared with ${PARTNER}` : `Share my manual with ${PARTNER}`}
            variant={state.love.shared ? "quiet" : "primary"}
            onPress={() =>
              update((s) => (s.love ? { ...s, love: { ...s.love, shared: true } } : s))
            }
          />
        </Card>
      )}
      {view === "compare" &&
        (state.love.shared ? (
          <>
            <Small>
              No percentages. Just where you fit, where stress may clash, and one thing to try.
            </Small>
            <Callout title="Where you fit" color={colors.aligned}>
              <Body>
                You show love through {loveLanguages[me.language]?.toLowerCase()}, and {PARTNER}{" "}
                feels it most through {loveLanguages[partnerLove.language]?.toLowerCase()}. Both are
                about attention, just in different forms.
              </Body>
            </Callout>
            <Callout title="Where stress may clash" color={colors.accent}>
              <Body>
                {PARTNER} {attachmentNames[partnerLove.attachment]?.toLowerCase()} when things go
                quiet; you are {attachmentNames[me.attachment]?.toLowerCase()}. In a fight, silence
                can feel like distance to her even when it's calm for you.
              </Body>
            </Callout>
            <Callout title="One thing to try this week">
              <Body>
                When you need space, say “I need an hour, then I'm back”, and come back on time.
              </Body>
            </Callout>
          </>
        ) : (
          <Card>
            <Body>
              Share your manual first. {PARTNER} has already shared hers, and you'll see the
              comparison once you share yours.
            </Body>
          </Card>
        ))}
    </PreviewScreen>
  );
}
