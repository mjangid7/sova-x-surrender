import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  format,
  locales,
  messages,
  relationshipStatuses,
  type RelationshipStatus,
} from "@surrender/shared";
import { Steps } from "@/components/page";
import { Body, Button, Choice, ErrorText, Field, Heading, Screen, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { isAdult, parseBirthDate } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { keys } from "@/lib/queries";

const STEPS = 4;
/** Bump when the privacy promise or terms change, so members can be asked again. */
const CONSENT_VERSION = "2026-11";

/**
 * Onboarding in four screens: name, date of birth (under-18s are refused), relationship
 * status and language, then the privacy promise and consent (01-product-plan.md).
 */
export default function Onboarding() {
  const { m, locale, setLocale } = useI18n();
  const t = m.me.onboarding;
  const api = useApi();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [status, setStatus] = useState<RelationshipStatus | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [busy, setBusy] = useState(false);

  const birthDate = parseBirthDate(dob);

  function next() {
    setError(null);
    if (step === 2) {
      if (!birthDate) return setError(t.dobInvalid);
      if (!isAdult(birthDate)) return setRefused(true);
    }
    setStep(step + 1);
  }

  async function finish() {
    if (!api || !birthDate || !status) return;
    setBusy(true);
    setError(null);
    try {
      const profile = {
        display_name: name.trim(),
        date_of_birth: birthDate,
        relationship_status: status,
        language: locale,
        reminder_time: null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
        consent_at: new Date().toISOString(),
        consent_version: CONSENT_VERSION,
      };
      await api.saveProfile(profile);
      // Set it directly: the app shell reads it the moment it opens, before any refetch.
      queryClient.setQueryData(keys.profile, profile);
      router.replace("/today");
    } catch {
      setError(m.me.tryAgain);
    } finally {
      setBusy(false);
    }
  }

  if (refused) {
    return (
      <Screen>
        <Title>{m.brand}</Title>
        <Body>{t.underAge}</Body>
      </Screen>
    );
  }

  return (
    <Screen>
      <Steps
        current={step}
        total={STEPS}
        label={format(m.me.step, { current: step, total: STEPS })}
      />
      {step === 1 && (
        <>
          <Title>{t.nameTitle}</Title>
          <Body muted>{t.nameHint}</Body>
          <Field
            label={t.nameLabel}
            value={name}
            onChangeText={setName}
            maxLength={40}
            autoComplete="given-name"
            autoFocus
          />
        </>
      )}
      {step === 2 && (
        <>
          <Title>{t.dobTitle}</Title>
          <Body muted>{t.dobHint}</Body>
          <Field
            label={t.dobLabel}
            value={dob}
            onChangeText={setDob}
            placeholder="DD-MM-YYYY"
            keyboardType="numbers-and-punctuation"
            autoComplete="birthdate-full"
            maxLength={10}
            autoFocus
          />
        </>
      )}
      {step === 3 && (
        <>
          <Title>{t.statusTitle}</Title>
          {relationshipStatuses.map((s) => (
            <Choice
              key={s}
              label={t.statuses[s]}
              selected={status === s}
              onPress={() => setStatus(s)}
            />
          ))}
          <Heading>{t.languageTitle}</Heading>
          {locales.map((l) => (
            <Choice
              key={l}
              label={messages[l].languageName}
              selected={locale === l}
              onPress={() => setLocale(l)}
            />
          ))}
        </>
      )}
      {step === 4 && (
        <>
          <Title>{t.privacyTitle}</Title>
          {[t.privacy1, t.privacy2, t.privacy3, t.privacy4].map((line) => (
            <Body key={line}>• {line}</Body>
          ))}
          <Choice
            kind="checkbox"
            label={t.consent}
            selected={consent}
            onPress={() => setConsent(!consent)}
          />
        </>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <View style={{ flex: 1 }} />
      {step < STEPS ? (
        <Button
          label={m.me.next}
          onPress={next}
          disabled={
            (step === 1 && !name.trim()) ||
            (step === 2 && dob.length < 8) ||
            (step === 3 && !status)
          }
        />
      ) : (
        <Button label={t.start} onPress={() => void finish()} disabled={!consent} busy={busy} />
      )}
      {step > 1 && <Button label={m.me.back} variant="quiet" onPress={() => setStep(step - 1)} />}
    </Screen>
  );
}
