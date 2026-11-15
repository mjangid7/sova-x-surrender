import { useState } from "react";
import { View } from "react-native";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, space } from "@/lib/theme";
import { PARTNER, landscape, partnerLandscape, primerCards } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Bar, Callout, Chip, Chips, PreviewScreen } from "@/preview/ui";

/**
 * Our landscape (Couple's Mirror): five areas in plain words. You answer alone, then see
 * You, Partner and Together, after a short primer. Answers, not a score.
 */
export default function Landscape() {
  const { state, update } = usePreview();
  const [view, setView] = useState<"you" | "partner" | "together">("you");
  const [primed, setPrimed] = useState(0);
  const answered = landscape.every((d) => state.landscapeMine[d.id]);
  const gaps = landscape
    .map((d) => ({
      ...d,
      gap: Math.abs((state.landscapeMine[d.id] ?? 0) - (partnerLandscape[d.id] ?? 0)),
    }))
    .sort((a, b) => b.gap - a.gap);
  return (
    <PreviewScreen
      title="Our landscape"
      who={view === "you" ? "private" : "shared"}
      intro="How true is each of these for you, from 1 to 5?"
    >
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {(["you", "partner", "together"] as const).map((v) => (
          <View key={v} style={{ flex: 1 }}>
            <Button
              label={v === "you" ? "You" : v === "partner" ? PARTNER : "Together"}
              variant={view === v ? "primary" : "quiet"}
              disabled={v !== "you" && !answered}
              onPress={() => setView(v)}
            />
          </View>
        ))}
      </View>

      {view === "you" &&
        landscape.map((d) => (
          <Card key={d.id}>
            <Heading>{d.name}</Heading>
            <Small>{d.detail}</Small>
            <Chips>
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip
                  key={n}
                  label={String(n)}
                  selected={state.landscapeMine[d.id] === n}
                  onPress={() =>
                    update((s) => ({ ...s, landscapeMine: { ...s.landscapeMine, [d.id]: n } }))
                  }
                />
              ))}
            </Chips>
          </Card>
        ))}

      {view !== "you" && primed < primerCards.length && (
        <Callout title={`Before you look · ${primed + 1} of ${primerCards.length}`}>
          <Body>{primerCards[primed]}</Body>
          <Button label="Okay" variant="quiet" onPress={() => setPrimed((n) => n + 1)} />
        </Callout>
      )}

      {view === "partner" &&
        primed >= primerCards.length &&
        landscape.map((d) => (
          <Card key={d.id}>
            <Heading>{d.name}</Heading>
            <Bar
              value={partnerLandscape[d.id] ?? 0}
              max={5}
              color={colors.accent}
              label={`${PARTNER}: ${partnerLandscape[d.id]}`}
            />
          </Card>
        ))}

      {view === "together" && primed >= primerCards.length && (
        <>
          {landscape.map((d) => (
            <Card key={d.id}>
              <Heading>{d.name}</Heading>
              <Small>
                You {state.landscapeMine[d.id]} · {PARTNER} {partnerLandscape[d.id]}
              </Small>
              <Bar value={state.landscapeMine[d.id] ?? 0} max={5} label="You" />
              <Bar
                value={partnerLandscape[d.id] ?? 0}
                max={5}
                color={colors.accent}
                label={PARTNER}
              />
            </Card>
          ))}
          {gaps[0] && (
            <Callout title="This week's one focus">
              <Body>
                “{gaps[0].name}” is where you see things most differently. Bring it to this week's
                check-in as your one focus. Just one.
              </Body>
            </Callout>
          )}
        </>
      )}
    </PreviewScreen>
  );
}
