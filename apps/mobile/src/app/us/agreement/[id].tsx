import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { format } from "@surrender/shared";
import { PlanPrompt, usErrorText } from "@/components/us";
import { Body, Button, Card, ErrorText, Field, Heading, Screen, Small } from "@/components/ui";
import { useUsApi, type UsError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useSpace, useSpaceLive } from "@/lib/queries";
import { config } from "@/lib/config";
import { isDueForReview, reviewDaysFrom } from "@/lib/agreements";
import { confirmAction } from "@/lib/share";
import { AgreementAttachments } from "@/preview/topic-assist";

/** One agreement: accept it, change it, review how it is going, or end it. */
export default function AgreementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { m } = useI18n();
  const t = m.us.agreement;
  const api = useUsApi();
  const queryClient = useQueryClient();
  const { data, isLoading } = useSpace();
  useSpaceLive(data?.space?.id);
  const partner = data?.space?.partner?.name ?? "";
  const agreement = data?.agreements.find((a) => a.id === id);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<UsError | null>(null);
  const [busy, setBusy] = useState(false);

  if (!agreement)
    return (
      <Screen>
        <PageHero title={t.title} who="shared" />
        {!isLoading && <Body muted>{t.missing}</Body>}
      </Screen>
    );
  const a = agreement;
  const proposal = a.proposal ?? null;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["us"] });

  async function act(action: "accept" | "decline" | "end") {
    if (!api) return;
    setBusy(true);
    setError(null);
    const result = await api.agreementAction(a.id, action);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    await refresh();
    // Turning down a draft or ending an agreement leaves nothing to look at here.
    if (action === "end" || (action === "decline" && !proposal)) router.back();
  }

  async function save() {
    if (!api) return;
    setBusy(true);
    setError(null);
    const result = await api.editAgreement(a.id, {
      title: title.trim(),
      body: body.trim(),
      reviewInDays: reviewDaysFrom(a.reviewOn),
    });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setEditing(false);
    await refresh();
  }

  async function review(outcome: "working" | "needs_change") {
    if (!api) return;
    setBusy(true);
    setError(null);
    try {
      await api.reviewAgreement(a.id, outcome);
      await refresh();
    } catch {
      setError({ error: "server_error" });
    } finally {
      setBusy(false);
    }
  }

  function end() {
    confirmAction(t.endConfirmTitle, t.endConfirmBody, { cancel: t.cancel, confirm: t.end }, () => {
      void act("end");
    });
  }

  const dueForReview = isDueForReview(a);

  return (
    <Screen>
      <PageHero title={t.title} who="shared" />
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

      {proposal && !editing && (
        <Card>
          <Heading>{proposal.byMe ? t.edit : format(t.proposalTitle, { name: partner })}</Heading>
          <Body>{proposal.title}</Body>
          <Body>{proposal.body}</Body>
          {proposal.reviewOn && (
            <Small>{format(t.proposalNewReview, { date: proposal.reviewOn })}</Small>
          )}
          {proposal.byMe ? (
            <>
              <Body muted>{format(t.proposalMine, { name: partner })}</Body>
              <Button
                label={t.proposalWithdraw}
                variant="quiet"
                onPress={() => void act("decline")}
                busy={busy}
              />
            </>
          ) : (
            <>
              <Button label={t.proposalAccept} onPress={() => void act("accept")} busy={busy} />
              <Button
                label={t.proposalDecline}
                variant="quiet"
                onPress={() => void act("decline")}
              />
            </>
          )}
        </Card>
      )}

      {a.partnerReview === "needs_change" && (
        <Body>{format(t.partnerNeedsChange, { name: partner })}</Body>
      )}

      {dueForReview &&
        (a.myReview ? (
          a.myReview === "working" &&
          a.partnerReview !== "needs_change" && (
            <Body muted>{format(t.reviewedByMe, { name: partner })}</Body>
          )
        ) : (
          <Card>
            <Heading>
              {a.partnerReview === "working"
                ? format(t.partnerReviewed, { name: partner })
                : t.reviewNow}
            </Heading>
            <Button label={t.working} onPress={() => void review("working")} busy={busy} />
            <Button
              label={t.needsChange}
              variant="quiet"
              onPress={() => void review("needs_change")}
            />
          </Card>
        ))}

      {a.status !== "ended" && !editing && !proposal && (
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
          {a.status !== "draft" && <Button label={t.end} variant="quiet" onPress={end} />}
        </>
      )}
      {error && error.error !== "plan_required" && <ErrorText>{usErrorText(m, error)}</ErrorText>}
      <PlanPrompt m={m} error={error} />
      {config.previewEnabled && <AgreementAttachments agreementId={a.id} />}
    </Screen>
  );
}
