import { useState } from "react";
import { displayIndianMobile, format, isLoginCode } from "@sova/shared";
import { Body, Button, Card, ErrorText, Field, Heading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { authErrorMessage } from "@/lib/auth/messages";
import { useI18n } from "@/lib/i18n";

/**
 * Asks for a new login code before export or deletion, so a stolen or swapped SIM with
 * an unlocked app is not enough (05-security-and-privacy.md). The server accepts only a
 * login from the last ten minutes for these actions.
 */
export function ConfirmLogin(props: {
  action: string;
  danger?: string;
  onConfirmed(): Promise<void>;
  onCancel(): void;
}) {
  const { m } = useI18n();
  const { session, service } = useAuth();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const phone = session?.phone ?? "";

  async function send() {
    setBusy(true);
    setError(null);
    const result = await service.sendCode(phone);
    setBusy(false);
    if (result.ok) setSent(true);
    else setError(authErrorMessage(m, result.error, result.retryAfterSeconds));
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    const result = await service.verifyCode(phone, code);
    if (!result.ok) {
      setBusy(false);
      return setError(authErrorMessage(m, result.error, result.retryAfterSeconds));
    }
    try {
      await props.onConfirmed();
    } catch {
      setError(m.me.tryAgain);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <Heading>{m.me.settings.confirmTitle}</Heading>
      {props.danger && <Body>{props.danger}</Body>}
      {!sent ? (
        <Button label={m.app.sendCode} onPress={() => void send()} busy={busy} />
      ) : (
        <>
          <Body muted>
            {format(m.me.settings.confirmBody, { phone: displayIndianMobile(phone) })}
          </Body>
          {service.kind === "development" && <Body muted>{m.app.devHint}</Body>}
          <Field
            label={m.app.codeLabel}
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            maxLength={6}
          />
          <Button
            label={props.action}
            onPress={() => void confirm()}
            busy={busy}
            disabled={!isLoginCode(code)}
          />
        </>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <Button label={m.me.back} variant="quiet" onPress={props.onCancel} />
    </Card>
  );
}
