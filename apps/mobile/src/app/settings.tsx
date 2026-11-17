import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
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
import { parseTime } from "@/lib/dates";
import { pushToken, saveExport } from "@/lib/device";
import { useI18n } from "@/lib/i18n";
import { useLock } from "@/lib/lock";
import { stageInfo } from "@/lib/look";
import { keys, useMemory, useProfile } from "@/lib/queries";
import { useLifeStage } from "@/lib/stage";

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

  async function saveReminder(value: string | null) {
    await saveProfile({ reminder_time: value });
    if (value && api) {
      const device = await pushToken().catch(() => null);
      if (device) await api.registerPushToken(device.token, device.platform).catch(() => undefined);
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
        <Heading>Your stage</Heading>
        <Body
          muted
        >{`${stageInfo[life.stage].label}, ${life.age} (${life.look.name}). Coach's stories, questions and guides follow this.`}</Body>
        <Button label="Change my stage" variant="quiet" onPress={() => router.push("/stage")} />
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
            queryClient.clear();
            await service.signOut();
            router.replace("/welcome");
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

      <Button
        label={m.app.signOut}
        variant="quiet"
        onPress={() => {
          queryClient.clear();
          void service.signOut().then(() => router.replace("/welcome"));
        }}
      />
    </Screen>
  );
}
