import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { format } from "@surrender/shared";
import { PlanPrompt, SharedBadge, usErrorText } from "@/components/us";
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
import { useUsApi, type UsError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useSpace, useSpaceLive } from "@/lib/queries";
import { config } from "@/lib/config";
import { AgreementAttachments } from "@/preview/topic-assist";

/** One agreement: accept it, change it, review how it is going, or end it. */
export default function AgreementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { m } = useI18n();
  const t = m.us.agreement;
  const api = useUsApi();
  const queryClient = useQueryClient();
  const { data } = useSpace();
  useSpaceLive(data?.space?.id);
  const partner = data?.space?.partner?.name ?? "";
  const agreement = data?.agreements.find((a) => a.id === id);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<UsError | null>(null);
  const [busy, setBusy] = useState(false);

  if (!agreement) return <Screen>{null}</Screen>;
  const a = agreement;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["us"] });

  async function act(action: "accept" | "decline" | "end") {
    if (!api) return;
    setBusy(true);
    setError(null);
    const result = await api.agreementAction(a.id, action);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    await refresh();
    if (action !== "accept") router.back();
  }

  async function save() {
    if (!api) return;
    setBusy(true);
    const result = await api.editAgreement(a.id, {
      title: title.trim(),
      body: body.trim(),
      reviewInDays: 21,
    });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setEditing(false);
    await refresh();
  }

  const dueForReview =
    a.status !== "draft" &&
    a.status !== "ended" &&
    a.reviewOn !== null &&
    a.reviewOn <= new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <Screen>
      <Title>{t.title}</Title>
      <SharedBadge label={m.us.bothSee} />
      {editing ? (
        <>
          <Field label={t.titleLabel} value={title} onChangeText={setTitle} maxLength={120} />
          <Field
            label={t.bodyLabel}
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={2000}
          />
          <Button
            label={t.propose}
            onPress={() => void save()}
            busy={busy}
            disabled={!title.trim() || !body.trim()}
          />
        </>
      ) : (
        <Card>
          <Heading>{a.title}</Heading>
          <Body>{a.body}</Body>
          <Small>{t.statuses[a.status]}</Small>
          {a.reviewOn && a.status !== "ended" && (
            <Small>{format(t.review, { date: a.reviewOn })}</Small>
          )}
        </Card>
      )}

      {a.status === "draft" && !editing && (
        <>
          {a.acceptedByMe ? (
            <Body muted>{format(t.acceptedByMe, { name: partner })}</Body>
          ) : (
            <>
              {a.acceptedByPartner && <Body>{format(t.waitingForMe, { name: partner })}</Body>}
              <Button label={t.accept} onPress={() => void act("accept")} busy={busy} />
            </>
          )}
          <Button label={t.decline} variant="quiet" onPress={() => void act("decline")} />
        </>
      )}

      {dueForReview && (
        <Card>
          <Heading>{t.reviewNow}</Heading>
          <Button
            label={t.working}
            onPress={() => void api?.reviewAgreement(a.id, "working").then(refresh)}
          />
          <Button
            label={t.needsChange}
            variant="quiet"
            onPress={() => void api?.reviewAgreement(a.id, "needs_change").then(refresh)}
          />
        </Card>
      )}

      {a.status !== "ended" && !editing && (
        <>
          <Button
            label={t.edit}
            variant="quiet"
            onPress={() => {
              setTitle(a.title);
              setBody(a.body);
              setEditing(true);
            }}
          />
          {a.status !== "draft" && (
            <Button label={t.end} variant="quiet" onPress={() => void act("end")} />
          )}
        </>
      )}
      {error && error.error !== "plan_required" && <ErrorText>{usErrorText(m, error)}</ErrorText>}
      <PlanPrompt m={m} error={error} />
      {config.previewEnabled && <AgreementAttachments agreementId={a.id} />}
    </Screen>
  );
}
