import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { format } from "@surrender/shared";
import { LoadFailed, SharedBadge, usErrorText } from "@/components/us";
import {
  Body,
  Button,
  Card,
  ErrorText,
  Field,
  Heading,
  Screen,
  Small,
  Title,
} from "@/components/ui";
import { useUsApi, type Agreement, type SpaceData, type TopicSummary } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { usKeys, useSpace, useSpaceLive } from "@/lib/queries";
import { storage } from "@/lib/storage";
import { colors, space } from "@/lib/theme";
import { PENDING_INVITE } from "@/lib/invite";
import { confirmAction } from "@/lib/share";
import { agreementAsk } from "@/lib/agreements";
import { config } from "@/lib/config";
import { UsConflict, UsMore, UsTop } from "@/preview/us-sections";

/** The shared space: topics, agreements and appreciation in one place. */
export default function Us() {
  const { m } = useI18n();
  const t = m.us.space;
  const api = useUsApi();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useSpace();
  useSpaceLive(data?.space?.id);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A partner who tapped an invitation before signing up goes back to it now.
  const unpaired = data && !data.space?.partner;
  useEffect(() => {
    if (!unpaired) return;
    void storage.getItem(PENDING_INVITE).then((token) => {
      if (token) router.push(`/invite/${token}`);
    });
  }, [unpaired]);

  if (isLoading) return <Screen>{null}</Screen>;
  if (!data)
    return <Screen>{isError && <LoadFailed m={m} onRetry={() => void refetch()} />}</Screen>;
  const s = data.space;

  if (!s || !s.partner)
    return (
      <Screen>
        <Title>{m.us.start.title}</Title>
        <Body>{m.us.start.detail}</Body>
        {s?.pendingInviteExpiresAt && (
          <Small>
            {format(m.us.invite.waiting, {
              date: new Date(s.pendingInviteExpiresAt).toLocaleDateString("en-IN"),
            })}
          </Small>
        )}
        <Button
          label={s?.pendingInviteExpiresAt ? m.us.invite.newLink : m.us.start.button}
          onPress={() => router.push("/us/invite")}
        />
        {!s && data.past && <PastSpace past={data.past} />}
      </Screen>
    );

  const refresh = () => queryClient.invalidateQueries({ queryKey: usKeys.space });
  const sentToday = data.appreciations.some(
    (a) =>
      a.from === "me" &&
      a.day === new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()),
  );

  async function sendNote() {
    if (!api || !note.trim()) return;
    setBusy(true);
    setError(null);
    const result = await api.sendAppreciation(note.trim());
    setBusy(false);
    if (result.ok) {
      setNote("");
      void refresh();
    } else setError(result.flag?.text ?? usErrorText(m, result.error));
  }

  function leave() {
    confirmAction(t.leave, t.leaveConfirm, { cancel: t.cancel, confirm: t.leaveYes }, () => {
      void api?.leaveSpace().then(refresh);
    });
  }

  const openAgreements = data.agreements.filter((a) => a.status !== "ended");

  return (
    <Screen>
      <Title>{format(t.title, { name: s.partner.name })}</Title>
      <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
        <SharedBadge label={m.us.bothSee} />
        <Pressable accessibilityRole="link" onPress={() => router.push("/us/plan")}>
          <Small>{s.plan ? `★ ${t.plan}` : t.free}</Small>
        </Pressable>
      </View>

      {config.previewEnabled && <UsTop />}

      <Card>
        <Heading>{t.topics}</Heading>
        {s.limits.topicsPerMonth !== null && (
          <Small>
            {format(t.topicsLeft, {
              used: s.limits.topicsThisMonth,
              limit: s.limits.topicsPerMonth,
            })}
          </Small>
        )}
        {data.topics.length === 0 && <Body muted>{t.noTopics}</Body>}
        {data.topics.slice(0, 8).map((topic) => (
          <TopicRow key={topic.id} topic={topic} partner={s.partner?.name ?? ""} />
        ))}
        {s.limits.topicsPerMonth !== null && s.limits.topicsThisMonth >= s.limits.topicsPerMonth ? (
          // At the free limit: say so before anyone writes a whole opening message.
          <>
            <Small>{m.us.plan.limits.topics}</Small>
            <Button
              label={m.us.plan.seePlan}
              variant="quiet"
              onPress={() => router.push("/us/plan")}
            />
          </>
        ) : (
          <Button label={t.newTopic} onPress={() => router.push("/us/topic/new")} />
        )}
      </Card>

      {config.previewEnabled && <UsConflict />}

      <Card>
        <Heading>{t.agreements}</Heading>
        {s.limits.activeAgreementsMax !== null && (
          <Small>
            {format(t.agreementsLeft, {
              used: s.limits.activeAgreements,
              limit: s.limits.activeAgreementsMax,
            })}
          </Small>
        )}
        {openAgreements.length === 0 && <Body muted>{t.noAgreements}</Body>}
        {openAgreements.map((a) => (
          <AgreementRow key={a.id} agreement={a} />
        ))}
        <Button
          label={t.newAgreement}
          variant="quiet"
          onPress={() => router.push("/us/agreement/new")}
        />
      </Card>

      <Card>
        <Heading>{t.appreciation}</Heading>
        {sentToday ? (
          <Small>{t.sentToday}</Small>
        ) : (
          <>
            <Field
              label={t.appreciationPlaceholder}
              value={note}
              onChangeText={setNote}
              maxLength={280}
              multiline
            />
            <Button
              label={t.sendNote}
              onPress={() => void sendNote()}
              busy={busy}
              disabled={!note.trim()}
            />
          </>
        )}
        {error && <ErrorText>{error}</ErrorText>}
        {data.appreciations.length === 0 && <Body muted>{t.noNotes}</Body>}
        {data.appreciations.slice(0, 5).map((a) => (
          <Body key={a.createdAt}>
            {a.from === "me" ? t.fromYou : s.partner?.name}: {a.body}
          </Body>
        ))}
      </Card>

      <Card>
        <Heading>{t.compare}</Heading>
        <Small>{t.compareDetail}</Small>
        <Button label={t.compare} variant="quiet" onPress={() => router.push("/us/compare")} />
      </Card>

      <Card>
        <Heading>{t.weekly}</Heading>
        <Small>{t.weeklyDetail}</Small>
        {!s.plan && <Small>{m.us.plan.limits.weekly}</Small>}
        <Button label={t.weekly} variant="quiet" onPress={() => router.push("/us/weekly")} />
      </Card>

      {config.previewEnabled && <UsMore />}

      <Button label={t.leave} variant="quiet" onPress={leave} />
    </Screen>
  );
}

function TopicRow({ topic, partner }: { topic: TopicSummary; partner: string }) {
  const { m } = useI18n();
  const t = m.us.topic;
  const status =
    topic.status === "paused"
      ? t.paused
      : topic.status === "closed"
        ? t.closed
        : topic.status === "agreed"
          ? t.agreed
          : topic.turn === "me"
            ? t.yourTurn
            : topic.turn === "partner"
              ? format(t.partnerTurn, { name: partner })
              : format(t.stepOf, { step: topic.step, name: t.steps[String(topic.step) as "1"] });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${topic.title}. ${status}`}
      onPress={() => router.push(`/us/topic/${topic.id}`)}
      style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderColor: colors.line }}
    >
      <Body>{topic.title}</Body>
      <View style={{ flexDirection: "row", gap: 4, marginVertical: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <View
            key={n}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor:
                topic.status === "agreed" || n < topic.step
                  ? colors.aligned
                  : n === topic.step && topic.status === "open"
                    ? colors.primary
                    : colors.line,
            }}
          />
        ))}
      </View>
      <Small>{status}</Small>
    </Pressable>
  );
}

function AgreementRow({ agreement }: { agreement: Agreement }) {
  const { m } = useI18n();
  const ask = agreementAsk(agreement);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${agreement.title}. ${m.us.agreement.statuses[agreement.status]}`}
      onPress={() => router.push(`/us/agreement/${agreement.id}`)}
      style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderColor: colors.line }}
    >
      <Body>{agreement.title}</Body>
      <Small>
        {ask === "review"
          ? m.us.agreement.reviewDue
          : ask === "proposal"
            ? m.us.agreement.changeSuggested
            : m.us.agreement.statuses[agreement.status]}
      </Small>
    </Pressable>
  );
}

/** What a couple agreed, kept to read after their shared space closed. */
function PastSpace({ past }: { past: NonNullable<SpaceData["past"]> }) {
  const { m } = useI18n();
  const t = m.us.past;
  if (!past.agreements.length && !past.appreciations.length) return null;
  return (
    <Card>
      <Heading>
        {format(t.title, { date: new Date(past.closedAt).toLocaleDateString("en-IN") })}
      </Heading>
      <Small>{t.detail}</Small>
      {past.agreements.length > 0 && <Heading>{t.agreements}</Heading>}
      {past.agreements.map((a) => (
        <View key={a.id} style={{ gap: 2, paddingVertical: space.xs }}>
          <Body>{a.title}</Body>
          <Small>{a.body}</Small>
        </View>
      ))}
      {past.appreciations.length > 0 && <Heading>{t.notes}</Heading>}
      {past.appreciations.map((n) => (
        <Small key={n.createdAt}>{n.body}</Small>
      ))}
    </Card>
  );
}
