import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { CONSENT_VERSION, format, locales, messages, type RelationshipStatus } from "@sova/shared";
import { Steps } from "@/components/page";
import { Body, Button, Choice, ErrorText, Field, Heading, Screen, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { DateOfBirthField } from "@/components/dob-field";
import { GenderChoices, toGender, type GenderAnswer } from "@/components/gender-choices";
import { useMember } from "@/member/store";
import { situationStage, type Situation } from "@sova/shared/engine";
import { KidsToggle, SituationPicker } from "@/components/situation-picker";
import { today } from "@/lib/dates";

/** The profile keeps the six statuses the server knows; the device keeps the exact situation. */
const statusOf: Record<Situation, RelationshipStatus> = {
  single: "single",
  looking: "single",
  matchmaking: "single",
  dating: "dating",
  relationship: "dating",
  complicated: "dating",
  engaged: "engaged",
  married: "married",
  separated: "separated",
  divorced: "divorced",
  widowed: "single",
};
import { isAdult, parseBirthDate } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { keys } from "@/lib/queries";
import { storage } from "@/lib/storage";
import { PENDING_INVITE } from "@/lib/invite";
import { useAuth } from "@/lib/auth";

const STEPS = 5;

/**
 * Onboarding in five screens: name, gender, date of birth (under-18s are refused),
 * relationship status and language, then the privacy promise and consent
 * (01-product-plan.md). Gender, age and status together pick the lessons, questions and
 * coach tips (learn/personal.ts). Gender is kept with the profile, so the coach and
 * lessons can use it.
 */
export default function Onboarding() {
  const { m, locale, setLocale } = useI18n();
  const t = m.me.onboarding;
  const api = useApi();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [gender, setGender] = useState<GenderAnswer | undefined>(undefined);
  const [dob, setDob] = useState("");
  const { update } = useMember();
  const [situation, setSituation] = useState<Situation | undefined>(undefined);
  const [kids, setKids] = useState(false);
  const status = situation ? statusOf[situation] : null;
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [busy, setBusy] = useState(false);
  const { service } = useAuth();

  const birthDate = parseBirthDate(dob);

  function next() {
    setError(null);
    if (step === 3) {
      if (!birthDate) return setError(t.dobInvalid);
      if (!isAdult(birthDate)) return setRefused(true);
    }
    setStep(step + 1);
  }

  async function finish() {
    if (!api || !birthDate || !status || !situation) return;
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
      };
      await api.saveProfile(profile);
      // Consent is recorded by the server in the ledger, never written by the
      // client into the profile (issue #6).
      await api.setConsent("privacy_terms", true, {
        version: CONSENT_VERSION,
        source: "onboarding",
      });
      update((s) => ({
        ...s,
        gender: toGender(gender),
        lifeStage: {
          stage: situationStage[situation],
          situation,
          kids,
          age: null,
          askedAt: today(),
        },
      }));
      // Set it directly: the app shell reads it the moment it opens, before any refetch.
      queryClient.setQueryData(keys.profile, profile);
      // Someone who came from a partner's invitation goes straight back to it.
      const invite = await storage.getItem(PENDING_INVITE).catch(() => null);
      router.replace(invite ? `/invite/${invite}` : "/today");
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
        <Button
          label={m.app.signOut}
          variant="quiet"
          onPress={() => void service.signOut().then(() => router.replace("/welcome"))}
        />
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
          <Title>{t.genderTitle}</Title>
          <Body muted>{t.genderHint}</Body>
          <GenderChoices value={gender} onChange={setGender} />
        </>
      )}
      {step === 3 && (
        <>
          <Title>{t.dobTitle}</Title>
          <Body muted>{t.dobHint}</Body>
          <DateOfBirthField
            label={t.dobLabel}
            value={dob}
            onChange={setDob}
            invalidText={t.dobInvalid}
            pickLabel={t.dobPick}
            doneLabel={t.dobDone}
            autoFocus
          />
        </>
      )}
      {step === 4 && (
        <>
          <Title>{t.statusTitle}</Title>
          <Body muted>{t.statusHint}</Body>
          <SituationPicker value={situation} onChange={setSituation} />
          <Heading>{t.kidsTitle}</Heading>
          <KidsToggle value={kids} onChange={setKids} />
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
      {step === 5 && (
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
            (step === 2 && !gender) ||
            (step === 3 && !birthDate) ||
            (step === 4 && !status)
          }
        />
      ) : (
        <Button label={t.start} onPress={() => void finish()} disabled={!consent} busy={busy} />
      )}
      {step > 1 && <Button label={m.me.back} variant="quiet" onPress={() => setStep(step - 1)} />}
    </Screen>
  );
}
