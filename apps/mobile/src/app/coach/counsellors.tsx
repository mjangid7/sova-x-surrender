import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { counsellors } from "@/preview/content";
import { Callout, Chip, Chips, PreviewScreen } from "@/preview/ui";
import { useState } from "react";

const filters = ["Online", "Hindi", "Couples", "Family", "Separation"];

/** When coaching isn't enough: a vetted counsellor list (PairLume's expert network). */
export default function Counsellors() {
  const [on, setOn] = useState<string[]>(["Online"]);
  return (
    <PreviewScreen
      title="Find a counsellor"
      who="private"
      intro="The coach is not a therapist. When you need more, a trained person can help."
    >
      <Callout title="If you feel unsafe right now" color="#E36F5F">
        <Body>
          Tele-MANAS on 14416 is free and open day and night, for anyone. Women can also call the
          Women Helpline on 181. Free legal advice: NALSA on 15100. In danger, call 112.
        </Body>
      </Callout>
      <Chips>
        {filters.map((f) => (
          <Chip
            key={f}
            label={f}
            selected={on.includes(f)}
            onPress={() => setOn((x) => (x.includes(f) ? x.filter((y) => y !== f) : [...x, f]))}
          />
        ))}
      </Chips>
      {counsellors.map((c) => (
        <Card key={c.name}>
          <Heading>{c.name}</Heading>
          <Small>{c.detail}</Small>
          <Button
            label="Booking arrives with partner clinics"
            variant="quiet"
            disabled
            onPress={() => undefined}
          />
          <Small>{c.note}</Small>
        </Card>
      ))}
    </PreviewScreen>
  );
}
