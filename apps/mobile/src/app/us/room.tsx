import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { PARTNER, roomHistory, roomScript } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Bar, Callout, Chip, Chips, PreviewScreen } from "@/preview/ui";

/**
 * In-person talk (Relationship Mend): one phone between you listens, separates who is
 * speaking and gently guides. Both must agree first, audio is never stored, and instead of
 * a harmony score each partner rates the talk privately.
 */
export default function Room() {
  const { state, update } = usePreview();
  const [consent, setConsent] = useState({ me: false, partner: false });
  const [stage, setStage] = useState<"consent" | "live" | "done">("consent");
  const [shown, setShown] = useState(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (stage !== "live" || shown >= roomScript.length) return;
    const timer = setTimeout(() => setShown((n) => n + 1), 1600);
    return () => clearTimeout(timer);
  }, [stage, shown]);

  const lines = roomScript.slice(0, shown);
  const secs = (who: string) => lines.filter((l) => l.who === who).reduce((n, l) => n + l.secs, 0);
  const mine = secs("You");
  const theirs = secs(PARTNER);
  const rating = state.ratings.room;

  if (stage === "consent") {
    return (
      <PreviewScreen
        title="Talk in person"
        who="shared"
        intro="Put one phone between you. It listens, shows who said what, and steps in gently."
      >
        <Card>
          <Heading>Before we start, both of you agree</Heading>
          <Body muted>
            Audio is turned into text and deleted. The transcript is shared with both of you and you
            can delete it.
          </Body>
          <Chips>
            <Chip
              label={consent.me ? "✓ You agree" : "You: I agree"}
              selected={consent.me}
              onPress={() => setConsent((c) => ({ ...c, me: true }))}
            />
            <Chip
              label={consent.partner ? `✓ ${PARTNER} agrees` : `${PARTNER}: I agree`}
              selected={consent.partner}
              onPress={() => setConsent((c) => ({ ...c, partner: true }))}
            />
          </Chips>
        </Card>
        <Button
          label="Start listening"
          disabled={!consent.me || !consent.partner}
          onPress={() => setStage("live")}
        />
        <Heading>Past talks</Heading>
        <Field label="Search" value={search} onChangeText={setSearch} />
        {roomHistory
          .filter((h) => `${h.title} ${h.summary}`.toLowerCase().includes(search.toLowerCase()))
          .map((h) => (
            <Card key={h.title}>
              <Small>
                {new Date(`${h.day}T00:00:00`).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}{" "}
                · {h.mins} min
              </Small>
              <Heading>{h.title}</Heading>
              <Body muted>{h.summary}</Body>
            </Card>
          ))}
      </PreviewScreen>
    );
  }

  return (
    <PreviewScreen title={stage === "live" ? "Listening…" : "Talk summary"} who="shared">
      <Card>
        <Small>Who spoke how much</Small>
        <Body>You · {mine}s</Body>
        <Bar value={mine} max={Math.max(mine + theirs, 1)} />
        <Body>
          {PARTNER} · {theirs}s
        </Body>
        <Bar value={theirs} max={Math.max(mine + theirs, 1)} color={colors.accent} />
      </Card>
      {lines.map((l, i) => (
        <View
          key={i}
          style={{
            gap: 2,
            alignSelf: l.who === "You" ? "flex-end" : "flex-start",
            maxWidth: "88%",
          }}
        >
          <Text
            style={{
              fontFamily: font.bodySemibold,
              fontSize: 12,
              color: l.who === "Mediator" ? colors.aligned : colors.textSecondary,
            }}
          >
            {l.who}
          </Text>
          <View
            style={{
              backgroundColor:
                l.who === "Mediator"
                  ? colors.alignedBackground
                  : l.who === "You"
                    ? colors.primary
                    : colors.surface,
              borderRadius: 16,
              padding: space.md,
            }}
          >
            <Text
              style={{
                fontFamily: font.body,
                fontSize: 15,
                color: l.who === "You" ? colors.surface : colors.text,
              }}
            >
              {l.text}
            </Text>
          </View>
        </View>
      ))}
      {stage === "live" ? (
        <>
          <Button label="Take a breather" variant="quiet" onPress={() => undefined} />
          <Button
            label="End and summarise"
            onPress={() => {
              setShown(roomScript.length);
              setStage("done");
            }}
          />
        </>
      ) : (
        <>
          <Callout title="Summary, in neutral words">
            <Body>
              You both named fears about money. Meera's worry comes from debt at home growing up,
              not from judging you. You offered to own the loan plan.
            </Body>
          </Callout>
          <Callout title="Draft agreement" color={colors.accent}>
            <Body>I own the loan plan, with a monthly update on the 1st.</Body>
          </Callout>
          <Card>
            <Heading>How did that go, for you?</Heading>
            <Small>Private. {PARTNER} rates separately and neither of you sees the other's.</Small>
            <Chips>
              {["Worse", "Same", "A bit better", "Much better"].map((label, i) => (
                <Chip
                  key={label}
                  label={label}
                  selected={rating === i}
                  onPress={() => update((s) => ({ ...s, ratings: { ...s.ratings, room: i } }))}
                />
              ))}
            </Chips>
            {rating !== undefined && (
              <Small>
                Saved. Over time you'll see your own trend, never a score of the relationship.
              </Small>
            )}
          </Card>
        </>
      )}
    </PreviewScreen>
  );
}
