import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { format } from "@surrender/shared";
import { usErrorText } from "@/components/us";
import { Body, Button, ErrorText, Field, Screen, Small } from "@/components/ui";
import { useUsApi } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { usKeys } from "@/lib/queries";
import { shareText } from "@/lib/share";
import { useAskForNotifications } from "@/components/push-setup";

/**
 * An editable invitation, sent by WhatsApp or SMS through the phone's share sheet. The
 * link is made only when the member shares, so each share is one single-use link.
 */
export default function InviteScreen() {
  const { m } = useI18n();
  const t = m.us.invite;
  const api = useUsApi();
  const queryClient = useQueryClient();
  const askForNotifications = useAskForNotifications();
  const [message, setMessage] = useState(t.defaultMessage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // On a computer the link goes to the clipboard, or is shown to copy by hand.
  const [copied, setCopied] = useState<{ text: string; done: boolean } | null>(null);

  async function share() {
    if (!api) return;
    setBusy(true);
    setError(null);
    const created = await api.createInvite(message.replace("{link}", "").trim().slice(0, 500));
    setBusy(false);
    if (!created.ok) return setError(usErrorText(m, created.error));
    const text = message.includes("{link}")
      ? format(message, { link: created.value.url })
      : `${message}\n${created.value.url}`;
    const shared = await shareText(text);
    void queryClient.invalidateQueries({ queryKey: usKeys.space });
    // So the inviter hears when their partner joins.
    await askForNotifications();
    if (shared === "shared") router.back();
    else setCopied({ text, done: shared === "copied" });
  }

  return (
    <Screen>
      <PageHero title={t.title} intro={t.detail} />
      <Field
        label={t.messageLabel}
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={600}
      />
      <Small>{m.us.start.detail}</Small>
      {error && <ErrorText>{error}</ErrorText>}
      {copied && (
        <>
          {copied.done && <Body>✓ {m.result.copied}</Body>}
          <Body selectable>{copied.text}</Body>
        </>
      )}
      <Button label={t.share} onPress={() => void share()} busy={busy} disabled={!message.trim()} />
    </Screen>
  );
}
