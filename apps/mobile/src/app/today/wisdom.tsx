import { useState } from "react";
import { Text, View } from "react-native";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, radius, space } from "@/lib/theme";
import { shareText } from "@/lib/share";
import { PARTNER, daysBetween, today, wisdom } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { ShareWithPartner } from "@/preview/chat-ui";
import { Chip, Chips, PreviewScreen } from "@/preview/ui";

const skies = [
  { name: "Dawn", bg: "#FBE3D6", fg: "#5E1730" },
  { name: "Midday", bg: "#E3F3F1", fg: "#0F3F3B" },
  { name: "Golden hour", bg: "#FBF0D6", fg: "#5A3A00" },
  { name: "Dusk", bg: "#5E1730", fg: "#FFFFFF" },
];

/** Daily wisdom with a plain-English decoder and a shareable card (Daily Quotes, Vesper, Virtus). */
export default function Wisdom() {
  const { state, update } = usePreview();
  const [index, setIndex] = useState(daysBetween("2026-01-01", today()) % wisdom.length);
  const [sky, setSky] = useState(0);
  const [reflection, setReflection] = useState("");
  const w = wisdom[index] ?? wisdom[0];
  const s = skies[sky] ?? skies[0];
  if (!w || !s) return null;
  const saved = state.wisdomSaved.includes(w.id);

  return (
    <PreviewScreen
      title="Daily wisdom"
      who="private"
      intro="Every quote comes from a verified list, with its source. This sample list is checked before launch."
    >
      <Card>
        <Small>{w.tradition}</Small>
        <Text
          style={{ fontFamily: font.heading, fontSize: 22, lineHeight: 30, color: colors.text }}
        >
          “{w.text}”
        </Text>
        <Small>{w.source}</Small>
      </Card>
      <Card>
        <Heading>What it means</Heading>
        <Body>{w.meaning}</Body>
      </Card>
      <Card>
        <Heading>Reflect</Heading>
        <Field label={w.question} value={reflection} onChangeText={setReflection} multiline />
        <Button
          label={saved ? "Saved to your journal" : "Save"}
          variant={saved ? "quiet" : "primary"}
          onPress={() =>
            update((st) => ({ ...st, wisdomSaved: [...new Set([...st.wisdomSaved, w.id])] }))
          }
        />
      </Card>

      <ShareWithPartner share="wisdom" id={w.id} label={`Send to ${PARTNER}`} />

      <Heading>Share as a card</Heading>
      <View
        style={{
          backgroundColor: s.bg,
          borderRadius: radius.lg,
          padding: space.xxl,
          gap: space.md,
        }}
      >
        <Text style={{ fontFamily: font.heading, fontSize: 20, lineHeight: 28, color: s.fg }}>
          “{w.text}”
        </Text>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: s.fg }}>
          {w.source} · Surrender
        </Text>
      </View>
      <Chips>
        {skies.map((k, i) => (
          <Chip key={k.name} label={k.name} selected={i === sky} onPress={() => setSky(i)} />
        ))}
      </Chips>
      <Button
        label="Share card"
        variant="quiet"
        onPress={() => void shareText(`“${w.text}” ${w.source}`)}
      />
      <Button
        label="Another passage"
        variant="quiet"
        onPress={() => setIndex((i) => (i + 1) % wisdom.length)}
      />
    </PreviewScreen>
  );
}
