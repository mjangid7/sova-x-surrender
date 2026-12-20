import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { coupleMemory, patterns } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { PreviewScreen, Tag } from "@/preview/ui";

/**
 * Couple memory (PairLume) and recurring patterns (Resolve). Both partners see every row and
 * either can delete one. Nothing here comes from either person's private coach.
 */
export default function Memory() {
  const { state, update } = usePreview();
  const rows = coupleMemory.filter((r) => !state.memoryHidden.includes(r.text));
  return (
    <PreviewScreen
      title="What we've learned"
      who="shared"
      intro="The mediator remembers what you both said in shared topics, so you never start from zero."
    >
      {rows.map((r) => (
        <Card key={r.text}>
          <Tag
            text={r.kind}
            tone={r.kind === "Resolved" || r.kind === "Agreement" ? "aligned" : "discuss"}
          />
          <Body>{r.text}</Body>
          <Button
            label="Forget this"
            variant="quiet"
            onPress={() => update((s) => ({ ...s, memoryHidden: [...s.memoryHidden, r.text] }))}
          />
        </Card>
      ))}
      {state.memoryHidden.length > 0 && (
        <Button
          label="Restore forgotten rows (preview only)"
          variant="quiet"
          onPress={() => update((s) => ({ ...s, memoryHidden: [] }))}
        />
      )}
      <Heading>Patterns over time</Heading>
      <Small>
        What tends to set off a hard conversation, from your last three months of topics.
      </Small>
      {patterns.map((p) => (
        <Card key={p.trigger}>
          <Heading>
            {p.trigger} · {p.count} times
          </Heading>
          <Body muted>{p.note}</Body>
        </Card>
      ))}
    </PreviewScreen>
  );
}
