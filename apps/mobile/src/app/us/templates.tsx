import { router } from "expo-router";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { agreementTemplates } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { PreviewScreen, Tag } from "@/preview/ui";

/**
 * Agreement templates: whole-loop domain ownership (CouplesGPT), micro-commitment pacts, and
 * attachments that look forward, such as a rota or budget (BetweenUs' vault, kept safer).
 */
export default function Templates() {
  const { state, update } = usePreview();
  const files = state.attachments.sample ?? [];
  return (
    <PreviewScreen
      title="Agreement templates"
      who="shared"
      intro="Owners, not helpers: the owner plans, does and remembers. The other doesn't check."
    >
      {agreementTemplates.map((t) => (
        <Card key={t.name}>
          <Tag text={t.name} tone="aligned" />
          <Small>{t.detail}</Small>
          <Heading>{t.title}</Heading>
          <Body>{t.body}</Body>
          <Button
            label="Use this template"
            variant="quiet"
            onPress={() => router.push("/us/agreement/new")}
          />
        </Card>
      ))}
      <Card>
        <Heading>Attachments</Heading>
        <Small>
          Add a budget, a rota or a schedule to an agreement, so it's clear what you agreed to.
        </Small>
        {files.map((f) => (
          <Body key={f}>· {f}</Body>
        ))}
        <Button
          label="Attach a file"
          variant="quiet"
          onPress={() =>
            update((s) => ({
              ...s,
              attachments: {
                ...s.attachments,
                sample: [...files, `Chore rota ${files.length}.png`],
              },
            }))
          }
        />
      </Card>
    </PreviewScreen>
  );
}
