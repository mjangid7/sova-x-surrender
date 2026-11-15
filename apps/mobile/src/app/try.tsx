import { Body, Card, Small } from "@/components/ui";
import { LinkRow, PreviewScreen } from "@/preview/ui";

/**
 * Try before signing up (Virtus, Visits Left, LoveType): a few tools that work on this device
 * with no account. What you do here moves into your account when you sign up.
 */
export default function Try() {
  return (
    <PreviewScreen
      title="Try it first"
      intro="No account needed. Everything stays on this phone until you sign up."
    >
      <Card>
        <LinkRow
          icon="♡"
          title="Love profile"
          detail="Three minutes: attachment, love language, conflict style"
          href="/grow/love"
        />
        <LinkRow
          icon="⌂"
          title="Visits left"
          detail="Time with the people you love"
          href="/grow/visits"
        />
        <LinkRow
          icon="❦"
          title="Daily wisdom"
          detail="A passage and what it means"
          href="/today/wisdom"
        />
        <LinkRow
          icon="≋"
          title="Calm down"
          detail="Five steps when feelings run high"
          href="/coach/calm"
        />
      </Card>
      <Body muted>
        The private coach, your partner space and family circles need an account, so your data stays
        yours.
      </Body>
      <Small>Sign up with your phone number from the welcome screen when you're ready.</Small>
    </PreviewScreen>
  );
}
