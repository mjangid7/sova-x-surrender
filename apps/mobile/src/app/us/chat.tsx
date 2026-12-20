import { Body, Screen, Title } from "@/components/ui";

/**
 * Partner chat arrives with the Us phase (Phase 2), backed by the real shared
 * space. The scripted sample partner was deleted in the Phase 0 kill list, so
 * until then this route only says so.
 */
export default function PartnerChat() {
  return (
    <Screen>
      <Title>Chat is coming with Us</Title>
      <Body>
        A private thread for the two of you opens when Us launches. Nothing here yet — no sample
        partner, no pretend messages.
      </Body>
    </Screen>
  );
}
