import { PageHero } from "@/components/page";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { displayIndianMobile, format, isLoginCode } from "@surrender/shared";
import { Button, ErrorText, Field, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { authErrorMessage } from "@/lib/auth/messages";
import { useI18n } from "@/lib/i18n";

const RESEND_SECONDS = 30;

export default function CodeScreen() {
  const { m } = useI18n();
  const { service } = useAuth();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function verify(value = code) {
    if (!phone || !isLoginCode(value)) return;
    setBusy(true);
    setError(null);
    const result = await service.verifyCode(phone, value);
    setBusy(false);
    if (!result.ok) return setError(authErrorMessage(m, result.error));
    router.replace("/today");
  }

  async function resend() {
    if (!phone) return;
    setWait(RESEND_SECONDS);
    const result = await service.sendCode(phone);
    if (!result.ok) setError(authErrorMessage(m, result.error));
  }

  return (
    <Screen>
      <PageHero
        title={m.app.codeTitle}
        intro={format(m.app.codeDetail, { phone: displayIndianMobile(phone ?? "") })}
      />
      <Field
        label={m.app.codeLabel}
        value={code}
        onChangeText={(text) => {
          const digits = text.replace(/\D/g, "").slice(0, 6);
          setCode(digits);
          if (digits.length === 6) void verify(digits);
        }}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus
      />
      {error && <ErrorText>{error}</ErrorText>}
      <Button
        label={m.app.verify}
        onPress={() => void verify()}
        busy={busy}
        disabled={!isLoginCode(code)}
      />
      <Button
        label={wait > 0 ? format(m.app.resendIn, { seconds: wait }) : m.app.resend}
        variant="quiet"
        disabled={wait > 0}
        onPress={() => void resend()}
      />
      <Button label={m.app.changeNumber} variant="quiet" onPress={() => router.back()} />
    </Screen>
  );
}
