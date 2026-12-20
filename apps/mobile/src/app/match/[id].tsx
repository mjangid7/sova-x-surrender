import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { format } from "@surrender/shared";
import { SharedLine } from "@/components/us";
import { Body, Button, Card, Choice, ErrorText, Small, Title, styles } from "@/components/ui";
import { useMatchApi, type MatchFlag, type MatchLine, type ReportReason } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useMatchConversation, useMatchLive } from "@/lib/queries";
import { shareText } from "@/lib/share";
import { colors, space } from "@/lib/theme";
import { withMatchGate } from "@/components/match-gate";

const REASONS: ReportReason[] = [
  "disrespect",
  "fake",
  "harassment",
  "married",
  "underage",
  "other",
];

/**
 * A guided first conversation. It opens on where the two differ; every message passes the
 * safety check, and report or block is always one tap away.
 */
function MatchConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { m } = useI18n();
  const t = m.match.chat;
  const api = useMatchApi();
  const queryClient = useQueryClient();
  useMatchLive();
  const { data: c } = useMatchConversation(id ?? "");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const list = useRef<FlatList<MatchLine>>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["match"] });

  const flagText = (flag: MatchFlag) =>
    ({
      not_delivered: t.notDelivered,
      self_harm: t.selfHarm,
      restricted: t.restricted,
      rephrase: t.rephrase,
      holding: t.holding,
    })[flag];

  async function send() {
    const message = input.trim();
    if (!api || !id || !message || busy) return;
    setBusy(true);
    setNotice(null);
    const result = await api.sendMessage(id, message);
    setBusy(false);
    if (result.ok) setInput("");
    else if (result.flag) {
      setNotice(flagText(result.flag));
      // A message that was not delivered is gone; one that needs rewording stays.
      if (result.flag !== "rephrase" && result.flag !== "holding") setInput("");
    } else setNotice(result.error === "restricted" ? t.restricted : m.match.tryAgain);
    await refresh();
  }

  async function act(run: () => Promise<{ ok: boolean }>, done?: string) {
    setNotice(null);
    const result = await run();
    setNotice(result.ok ? (done ?? null) : m.match.tryAgain);
    await refresh();
    return result.ok;
  }

  if (!c || !api) return <SafeAreaView style={styles.screen} />;
  const s = c.suggestion;
  const name = s?.person.firstName ?? "";
  const open = c.status === "open";
  const areaList = (areas: string[]) =>
    areas.map((a) => m.quiz.areas[a as "money"] ?? a).join(", ");

  const familyRequest = c.familyLinks.find((l) => !l.mine && l.state === "awaiting_consent");
  const myLink = c.familyLinks.find((l) => l.mine);

  async function share() {
    if (!api || !s) return;
    const result = await api.requestFamilyLink(s.id);
    if (!result.ok) return setNotice(m.match.tryAgain);
    await refresh();
    const shared = await shareText(result.value.url);
    if (shared !== "shared")
      setNotice(
        shared === "copied" ? `✓ ${m.result.copied}: ${result.value.url}` : result.value.url,
      );
  }

  async function couple() {
    if (!api || !id) return;
    const result = await api.becomeCouple(id);
    if (!result.ok)
      return setNotice(
        result.error === "already_paired" ? m.us.invite.alreadyPaired : m.match.tryAgain,
      );
    await refresh();
    if (result.value.spaceId) router.replace("/us");
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.sm }}>
          <Title>{name}</Title>
          {s && s.fit.aligned.length > 0 && (
            <Small>
              {m.match.weekly.fit}: {areaList(s.fit.aligned)}
            </Small>
          )}
          {s && (
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Button label={t.report} variant="quiet" onPress={() => setReporting(!reporting)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={t.block}
                  variant="quiet"
                  onPress={() =>
                    void act(() => api.block(s.id), t.reported).then((ok) => ok && router.back())
                  }
                />
              </View>
            </View>
          )}
        </View>
        {reporting && s ? (
          <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.sm }}>
            {REASONS.map((reason) => (
              <Choice
                key={reason}
                label={t.reasons[reason]}
                selected={false}
                onPress={() =>
                  void act(() => api.report(s.id, reason), t.reported).then(
                    (ok) => ok && router.back(),
                  )
                }
              />
            ))}
          </ScrollView>
        ) : (
          <FlatList
            ref={list}
            data={c.messages}
            keyExtractor={(line) => line.id}
            contentContainerStyle={{ padding: space.xl, gap: space.md, flexGrow: 1 }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
            renderItem={({ item }) =>
              item.author === "guide" ? (
                <SharedLine
                  author="mediator"
                  who={t.guideName}
                  text={format(t.guide, { areas: areaList(item.areas) })}
                />
              ) : (
                <SharedLine
                  author={item.author === "me" ? "me" : "partner"}
                  who={item.author === "me" ? "" : name}
                  text={item.text}
                />
              )
            }
          />
        )}
        <View style={{ padding: space.lg, gap: space.sm, backgroundColor: colors.ground }}>
          {notice && <ErrorText>{notice}</ErrorText>}
          {familyRequest && (
            <Card>
              <Body>{format(m.match.family.request, { name })}</Body>
              <Button
                label={m.match.family.allow}
                onPress={() => void act(() => api.consentFamilyLink(familyRequest.id, true))}
              />
              <Button
                label={m.match.family.decline}
                variant="quiet"
                onPress={() => void act(() => api.consentFamilyLink(familyRequest.id, false))}
              />
            </Card>
          )}
          {c.status === "coupled" && <Body muted>{t.coupled}</Body>}
          {c.status === "closed" && <Body muted>{t.closed}</Body>}
          {open && (
            <>
              {myLink?.state === "awaiting_consent" && <Small>{m.match.family.requested}</Small>}
              {myLink?.state === "declined" && <Small>{m.match.family.declined}</Small>}
              {myLink?.state === "shared" && myLink.expiresAt && (
                <Small>
                  {format(m.match.family.shared, {
                    date: new Date(myLink.expiresAt).toLocaleDateString("en-IN"),
                  })}
                </Small>
              )}
              {(!myLink || myLink.state !== "awaiting_consent") && (
                <Button label={m.match.family.share} variant="quiet" onPress={() => void share()} />
              )}
              {c.iWantCouple ? (
                <Small>{t.coupleWaiting}</Small>
              ) : (
                <Button label={t.couple} variant="quiet" onPress={() => void couple()} />
              )}
              <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-end" }}>
                <TextInput
                  accessibilityLabel={t.placeholder}
                  placeholder={t.placeholder}
                  placeholderTextColor={colors.textSecondary}
                  value={input}
                  onChangeText={setInput}
                  multiline
                  maxLength={2000}
                  style={[styles.input, { flex: 1, maxHeight: 140, paddingVertical: space.md }]}
                />
                <Button
                  label={t.send}
                  onPress={() => void send()}
                  busy={busy}
                  disabled={!input.trim()}
                />
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default withMatchGate(MatchConversationScreen);
