import { PageHero } from "@/components/page";
import { router } from "expo-router";
import { useState } from "react";
import { normaliseIndianMobile } from "@sova/shared";
import { Body, Button, ErrorText, Field, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { authErrorMessage } from "@/lib/auth/messages";

export default function PhoneScreen() {
  const { m } = useI18n();
  const { service } = useAuth();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    const phone = normaliseIndianMobile(value);
    if (!phone) return setError(m.app.phoneInvalid);
    setBusy(true);
    setError(null);
    const result = await service.sendCode(phone);
    setBusy(false);
    if (!result.ok) return setError(authErrorMessage(m, result.error, result.retryAfterSeconds));
    router.push({ pathname: "/login/code", params: { phone } });
  }

  return (
    <Screen>
      <PageHero title={m.app.phoneTitle} intro={m.app.phoneDetail} />
      <Field
        label={m.app.phoneLabel}
        value={value}
        onChangeText={setValue}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        placeholder="98765 43210"
        maxLength={16}
        onSubmitEditing={() => void send()}
      />
      {error && <ErrorText>{error}</ErrorText>}
      {service.kind === "development" && <Body muted>{m.app.devHint}</Body>}
      <Button label={m.app.sendCode} onPress={() => void send()} busy={busy} disabled={!value} />
    </Screen>
  );
}
