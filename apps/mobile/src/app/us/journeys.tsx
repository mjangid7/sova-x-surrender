import { router } from "expo-router";
import { useState } from "react";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { hardTalkTemplates, journeys } from "@/preview/content";
import { PreviewScreen } from "@/preview/ui";

/** Guided journeys by domain (Bridge) and openers for hard talks (Relationship Mend). */
export default function Journeys() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <PreviewScreen
      title="Journeys"
      who="shared"
      intro="Three short steps each. Every step can become a mediated topic."
    >
      {journeys.map((j) => (
        <Card key={j.id}>
          <Heading>{j.name}</Heading>
          <Small>{j.detail}</Small>
          {open === j.id ? (
            <>
              {j.steps.map((s, i) => (
                <Body key={s}>
                  {i + 1}. {s}
                </Body>
              ))}
              <Button
                label={`Start: “${j.template}”`}
                onPress={() => router.push("/us/topic/new")}
              />
            </>
          ) : (
            <Button label="See the steps" variant="quiet" onPress={() => setOpen(j.id)} />
          )}
        </Card>
      ))}
      <Heading>For a hard conversation</Heading>
      {hardTalkTemplates.map((t) => (
        <Card key={t.name}>
          <Heading>{t.name}</Heading>
          <Body muted>“{t.opener}”</Body>
          <Button
            label="Use this opener"
            variant="quiet"
            onPress={() => router.push("/us/intake")}
          />
        </Card>
      ))}
    </PreviewScreen>
  );
}
