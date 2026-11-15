import { Body, Card, Heading, Small } from "@/components/ui";
import { colors } from "@/lib/theme";
import { PARTNER, issueMapSample } from "@/preview/content";
import { Callout, PreviewScreen } from "@/preview/ui";

/** The issue map (BetweenUs): agreement, differences, needs, and options with trade-offs. */
export default function IssueMap() {
  const m = issueMapSample;
  return (
    <PreviewScreen
      title="Issue map"
      who="shared"
      intro="The mediator's neutral summary of where you stand. Either of you can say it's wrong."
    >
      <Callout title="You both want" color={colors.aligned}>
        {m.both.map((x) => (
          <Body key={x}>• {x}</Body>
        ))}
      </Callout>
      <Callout title="Where you differ" color={colors.accent}>
        {m.differ.map((x) => (
          <Body key={x}>• {x}</Body>
        ))}
      </Callout>
      <Heading>The needs underneath</Heading>
      {m.needs.map((n) => (
        <Card key={n.who}>
          <Small>{n.who}</Small>
          <Body>{n.need}</Body>
        </Card>
      ))}
      <Heading>Options and what each costs</Heading>
      {m.options.map((o) => (
        <Card key={o.name}>
          <Heading>{o.name}</Heading>
          <Small>You: {o.you}</Small>
          <Small>
            {PARTNER}: {o.partner}
          </Small>
        </Card>
      ))}
    </PreviewScreen>
  );
}
