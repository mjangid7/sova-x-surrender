import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { displayIndianMobile, format, locales, messages } from "@surrender/shared";
import { ConfirmLogin } from "@/components/ConfirmLogin";
import {
  Body,
  Button,
  Card,
  Choice,
  ErrorText,
  Field,
  Heading,
  Screen,
  Small,
} from "@/components/ui";
import { useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { config } from "@/lib/config";
import { parseTime } from "@/lib/dates";
import { saveExport } from "@/lib/device";
import { registerDevice, unregisterDevice } from "@/lib/push";
import { useI18n } from "@/lib/i18n";
import { useLock } from "@/lib/lock";
import { situationInfo } from "@/lib/situation";
import { describe } from "@/learn/personal";
import { keys, useMemory, useProfile } from "@/lib/queries";
import { useLifeStage } from "@/lib/stage";
import { usePreview } from "@/preview/store";

export default function Settings() {
  const { m, locale, setLocale } = useI18n();
  const t = m.me.settings;
  const { session, service } = useAuth();
  const api = useApi();
  const queryClient = useQueryClient();
  const lock = useLock();
  const { data: profile } = useProfile();
  const { data: memory } = useMemory();
  const life = useLifeStage();
  const preview = usePreview();
  const [reminder, setReminder] = useState("");
  const [confirming, setConfirming] = useState<"export" | "delete" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setReminder(profile?.reminder_time ?? ""), [profile?.reminder_time]);

  async function saveProfile(patch: Partial<NonNullable<typeof profile>>) {
    if (!api || !profile) return;
    setError(null);
    try {
      await api.saveProfile({ ...profile, ...patch });
      await queryClient.invalidateQueries({ queryKey: keys.profile });
      setMessage(m.me.saved);
    } catch {
      setError(m.me.tryAgain);
    }
  }

  /** Signs out of this phone: no more notifications here, and no private copy left on it. */
  async function leave(unregisterWith: typeof api) {
    await unregisterDevice(unregisterWith);
    queryClient.clear();
    await service.signOut();
    if (config.supabase) await preview.forget();
    router.replace("/welcome");
  }

  async function saveReminder(value: string | null) {
    await saveProfile({ reminder_time: value });
    if (value && api) {
      const registered = await registerDevice(api, { ask: true });
      // Saved, but the phone won't show it: say so rather than let reminders go missing.
      if (!registered.ok && Platform.OS !== "web") setMessage(t.notificationsOff);
    }
  }

  return (
    <Screen>
      <PageHero title={m.app.settings} />
      {session && (
        <Small>{format(m.app.signedInAs, { phone: displayIndianMobile(session.phone) })}</Small>
      )}
      {message && <Body muted>{message}</Body>}
      {error && <ErrorText>{error}</ErrorText>}

      <Card>
        <Heading>You</Heading>
        <Body>{`${describe(life.me, situationInfo[life.situation].label)}${life.kids ? ", has children" : ""}`}</Body>
        <Body
          muted
        >{`${life.gender ? "Your gender, age" : "Your age"} and where you are pick your lessons, stories, questions, check-ups and coach tips.${life.gender ? "" : " Add your gender for lessons written for men or for women."} Only you and your coach use it.`}</Body>
        <Button label="My growth lessons" variant="quiet" onPress={() => router.push("/growth")} />
        <Button label="My check-up" variant="quiet" onPress={() => router.push("/checkup")} />
      </Card>

      <Card>
        <Heading>Personal picks</Heading>
        <Body muted>
          Your coach reads your check-ins and private answers to pick stories, lessons and questions
          that help, and to time gentle nudges. Only you see it.
        </Body>
        <Button label="See my plan" variant="quiet" onPress={() => router.push("/for-you")} />
        <Button
          label="How AI answers are reused"
          variant="quiet"
          onPress={() => router.push("/ai-cache")}
        />
        <Button
          label={preview.state.aiPaused ? "Resume personal picks" : "Pause personal picks"}
          variant="quiet"
          onPress={() => preview.update((s) => ({ ...s, aiPaused: !s.aiPaused }))}
        />
      </Card>

      <Card>
        <Heading>{t.reminderTitle}</Heading>
        <Small>{t.reminderHint}</Small>
        {Platform.OS === "web" && <Small>{t.reminderWeb}</Small>}
        <Field
          label={t.reminderLabel}
          value={reminder}
          onChangeText={setReminder}
          placeholder="20:30"
          maxLength={5}
        />
        <Button
          label={m.me.save}
          disabled={!parseTime(reminder)}
          onPress={() => void saveReminder(parseTime(reminder))}
        />
        {profile?.reminder_time && (
          <Button label={t.reminderOff} variant="quiet" onPress={() => void saveReminder(null)} />
        )}
      </Card>

      <Card>
        <Heading>{m.common.language}</Heading>
        {locales.map((l) => (
          <Choice
            key={l}
            label={messages[l].languageName}
            selected={l === locale}
            onPress={() => {
              setLocale(l);
              void saveProfile({ language: l });
            }}
          />
        ))}
      </Card>

      <Button label={t.expectations} variant="quiet" onPress={() => router.push("/expectations")} />

      <Card>
        <Heading>{t.memoryTitle}</Heading>
        {!memory?.length && <Body muted>{t.memoryEmpty}</Body>}
        {(memory ?? []).map((item) => (
          <View key={item.id} style={{ gap: 4 }}>
            <Small>
              {t.kinds[item.kind]}
              {item.status === "kept" ? ` · ${t.kept}` : ""}
            </Small>
            <Body>{item.content}</Body>
            <Button
              label={t.forget}
              variant="quiet"
              onPress={() =>
                void api
                  ?.forgetMemory(item.id)
                  .then(() => queryClient.invalidateQueries({ queryKey: keys.memory }))
              }
            />
          </View>
        ))}
      </Card>

      <Button
        label={t.reflectionsTitle}
        variant="quiet"
        onPress={() => router.push("/reflections")}
      />

      {lock.available && (
        <Card>
          <Heading>{t.appLock}</Heading>
          <Small>{t.appLockHint}</Small>
          <Button
            label={lock.enabled ? t.appLockOff : t.appLockOn}
            variant="quiet"
            onPress={() => void lock.setEnabled(!lock.enabled)}
          />
        </Card>
      )}

      {confirming === "export" ? (
        <ConfirmLogin
          action={t.exportTitle}
          onCancel={() => setConfirming(null)}
          onConfirmed={async () => {
            if (!api) return;
            await saveExport(await api.exportData());
            setConfirming(null);
            setMessage(t.exportReady);
          }}
        />
      ) : confirming === "delete" ? (
        <ConfirmLogin
          action={t.deleteConfirm}
          danger={t.deleteHint}
          onCancel={() => setConfirming(null)}
          onConfirmed={async () => {
            if (!api) return;
            await api.deleteAccount();
            // The server removed this phone's token with the account.
            await leave(null);
          }}
        />
      ) : (
        <>
          <Card>
            <Heading>{t.exportTitle}</Heading>
            <Small>{t.exportHint}</Small>
            <Button label={t.exportTitle} variant="quiet" onPress={() => setConfirming("export")} />
          </Card>
          <Card>
            <Heading>{t.deleteTitle}</Heading>
            <Small>{t.deleteHint}</Small>
            <Button label={t.deleteTitle} variant="quiet" onPress={() => setConfirming("delete")} />
          </Card>
        </>
      )}

      {(config.siteUrl || Platform.OS === "web") && (
        <Card>
          <Heading>{t.legalTitle}</Heading>
          {(["privacy", "terms", "grievance"] as const).map((page) => (
            <Button
              key={page}
              label={t[page]}
              variant="quiet"
              onPress={() => void Linking.openURL(`${config.siteUrl}/${page}`)}
            />
          ))}
        </Card>
      )}

      <Button
        label={
          life.lockedUntil ? "Profile details" : "Update my profile (where you are, gender, age)"
        }
        variant="quiet"
        onPress={() => router.push("/stage")}
      />

      <Button label={m.app.signOut} variant="quiet" onPress={() => void leave(api)} />
    </Screen>
  );
}
