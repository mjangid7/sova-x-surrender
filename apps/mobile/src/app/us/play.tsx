import { useState } from "react";
import { Switch, Text, View } from "react-native";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, font, radius, space } from "@/lib/theme";
import { PARTNER, ideas, knowMe, likelyCards, partnerIdeaYes } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Chip, Chips, PreviewScreen } from "@/preview/ui";
import { Icon } from "@/components/icons";

/**
 * Play: a shared-yes idea deck with "Not for me" and a dice roll (UnityPulse), and games to
 * play together (Knowly). A "no" is never shown to anyone, and only mutual yeses appear.
 */
export default function Play() {
  const { state, update } = usePreview();
  const [tab, setTab] = useState<"deck" | "games">("deck");
  const [roll, setRoll] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);
  const [quiz, setQuiz] = useState<number[]>([]);
  const [likely, setLikely] = useState(0);

  const deck = ideas.filter((i) => !i.adult || state.adultDeck);
  const next = deck.find((i) => !state.deck[i.id]);
  const matches = deck.filter((i) => state.deck[i.id] === "yes" && partnerIdeaYes.has(i.id));

  function answer(id: string, value: "yes" | "maybe" | "no") {
    update((s) => ({ ...s, deck: { ...s.deck, [id]: value } }));
  }
  function rollDice() {
    if (!matches.length) return;
    setRolling(true);
    setTimeout(() => {
      setRoll(matches[Math.floor(Math.random() * matches.length)]?.title ?? null);
      setRolling(false);
    }, 900);
  }

  return (
    <PreviewScreen title="Play" who="shared">
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            label="Idea deck"
            variant={tab === "deck" ? "primary" : "quiet"}
            onPress={() => setTab("deck")}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label="Games"
            variant={tab === "games" ? "primary" : "quiet"}
            onPress={() => setTab("games")}
          />
        </View>
      </View>

      {tab === "deck" && (
        <>
          <Small>
            Answer privately. {PARTNER} only sees ideas you both said yes to. “Not for me” is never
            shown.
          </Small>
          {next ? (
            <Card>
              <Small>
                {Object.keys(state.deck).length + 1} of {deck.length}
              </Small>
              <Heading>{next.title}</Heading>
              <Body muted>{next.detail}</Body>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <Button label="Yes" onPress={() => answer(next.id, "yes")} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button label="Maybe" variant="quiet" onPress={() => answer(next.id, "maybe")} />
                </View>
              </View>
              <Button
                label="Not for me. That's okay."
                variant="quiet"
                onPress={() => answer(next.id, "no")}
              />
            </Card>
          ) : (
            <Card>
              <Body>You've seen every card. Change your mind any time.</Body>
              <Button
                label="Start over"
                variant="quiet"
                onPress={() => update((s) => ({ ...s, deck: {} }))}
              />
            </Card>
          )}

          <Heading>Shared yeses · {matches.length}</Heading>
          {matches.map((m) => (
            <Body key={m.id}>♡ {m.title}</Body>
          ))}
          {matches.length === 0 && <Small>None yet. Keep answering.</Small>}

          <View
            style={{
              alignSelf: "center",
              width: 120,
              height: 120,
              borderRadius: radius.lg,
              backgroundColor: colors.primary,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ rotate: rolling ? "25deg" : "0deg" }],
            }}
          >
            <Icon name="dice" size={48} color={colors.onPrimary} />
          </View>
          <Button
            label="Let the dice decide tonight"
            disabled={!matches.length}
            busy={rolling}
            onPress={rollDice}
          />
          {roll && !rolling && (
            <Card>
              <Small>Tonight</Small>
              <Heading>{roll}</Heading>
            </Card>
          )}

          <Card>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: space.md,
              }}
            >
              <View style={{ flex: 1 }}>
                <Heading>Intimacy deck (18+)</Heading>
                <Small>
                  Off by default. Both partners must turn it on before any card appears for either.
                </Small>
              </View>
              <Switch
                accessibilityLabel="Intimacy deck"
                value={state.adultDeck}
                onValueChange={(v) => update((s) => ({ ...s, adultDeck: v }))}
                trackColor={{ true: colors.primary, false: colors.ground }}
              />
            </View>
          </Card>
        </>
      )}

      {tab === "games" && (
        <>
          <Heading>How well do you know {PARTNER}?</Heading>
          {knowMe.map((q, i) => {
            const picked = quiz[i];
            return (
              <Card key={q.q}>
                <Body>{q.q}</Body>
                <Chips>
                  {q.options.map((o, j) => (
                    <Chip
                      key={o}
                      label={picked !== undefined && j === q.answer ? `✓ ${o}` : o}
                      selected={picked === j}
                      onPress={() => setQuiz((x) => Object.assign([...x], { [i]: j }))}
                    />
                  ))}
                </Chips>
                {picked !== undefined && (
                  <Small>
                    {picked === q.answer ? "Right!" : `${PARTNER} said: ${q.options[q.answer]}`}
                  </Small>
                )}
              </Card>
            );
          })}
          <Heading>Who's more likely…</Heading>
          <Card>
            <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
              {likelyCards[likely % likelyCards.length]}
            </Text>
            <Small>Both point at the same time. Play on a video call or side by side.</Small>
            <Button label="Next card" variant="quiet" onPress={() => setLikely((n) => n + 1)} />
          </Card>
        </>
      )}
    </PreviewScreen>
  );
}
