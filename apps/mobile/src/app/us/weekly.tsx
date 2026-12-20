import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { format } from "@surrender/shared";
import { LoadFailed, PlanPrompt, usErrorText } from "@/components/us";
import { Body, Button, Card, ErrorText, Field, Heading, Screen, Small } from "@/components/ui";
import { useUsApi, type WeeklyAnswers } from "@/lib/api";
import { parseIndiaDateTime } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { useSpace, useSpaceLive, useWeekly } from "@/lib/queries";

const PROMPTS = ["wentWell", "adjust", "tryNext"] as const;

/**
 * The weekly check-in: three prompts, answered apart and read together, ending in at
 * most one new agreement. Part of the couple plan.
 */
export default function WeeklyScreen() {
  const { m } = useI18n();
  const t = m.us.weekly;
  const api = useUsApi();
  const queryClient = useQueryClient();
  const space = useSpace().data?.space;
  useSpaceLive(space?.id);
  const partner = space?.partner?.name ?? "";
  const { data, isLoading, refetch } = useWeekly();
  const [answers, setAnswers] = useState<WeeklyAnswers>({ wentWell: "", adjust: "", tryNext: "" });
  const [when, setWhen] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["us"] });

  if (!data)
    return <Screen>{!isLoading && <LoadFailed m={m} onRetry={() => void refetch()} />}</Screen>;
  if (!data.ok)
    return (
      <Screen>
        <PageHero title={t.title} intro={t.detail} />
        <PlanPrompt m={m} error={data.error} />
        {data.error.error !== "plan_required" && (
          <ErrorText>{usErrorText(m, data.error)}</ErrorText>
        )}
      </Screen>
    );
  const w = data.value;

  async function save() {
    if (!api) return;
    setBusy(true);
    setError(null);
    const result = await api.answerWeekly(answers);
    setBusy(false);
    if (!result.ok) setError(result.flag?.text ?? usErrorText(m, result.error));
    await refresh();
  }

  async function schedule() {
    const at = parseIndiaDateTime(when);
    if (!api) return;
    if (!at) return setError(t.badTime);
    if (new Date(at).getTime() <= Date.now()) return setError(t.pastTime);
    setError(null);
    try {
      await api.scheduleWeekly(at);
      await refresh();
    } catch {
      setError(m.us.tryAgain);
    }
  }

  async function complete() {
    if (!api) return;
    setBusy(true);
    const result = await api.completeWeekly(
      title.trim() && body.trim()
        ? { title: title.trim(), body: body.trim(), reviewInDays: 14 }
        : undefined,
    );
    setBusy(false);
    if (!result.ok) return setError(usErrorText(m, result.error));
    await refresh();
    router.back();
  }

  return (
    <Screen>
      <PageHero title={t.title} who="shared" intro={t.detail} />
      {w.completedAt ? (
        <Body>{t.done}</Body>
      ) : (
        <>
          <Card>
            {w.scheduledFor ? (
              <Small>
                {format(t.scheduled, {
                  time: new Date(w.scheduledFor).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  }),
                })}
              </Small>
            ) : null}
            <Field label={t.scheduleLabel} value={when} onChangeText={setWhen} />
            <Button
              label={t.schedule}
              variant="quiet"
              onPress={() => void schedule()}
              disabled={!parseIndiaDateTime(when)}
            />
          </Card>

          {!w.mine ? (
            <>
              {PROMPTS.map((key) => (
                <Field
                  key={key}
                  label={t.prompts[key]}
                  value={answers[key]}
                  onChangeText={(text) => setAnswers((a) => ({ ...a, [key]: text }))}
                  multiline
                  maxLength={1000}
                />
              ))}
              <Button
                label={t.save}
                onPress={() => void save()}
                busy={busy}
                disabled={PROMPTS.some((k) => !answers[k].trim())}
              />
            </>
          ) : !w.partner ? (
            <Body muted>{format(t.waiting, { name: partner })}</Body>
          ) : (
            <>
              <Heading>{t.together}</Heading>
              {PROMPTS.map((key) => (
                <Card key={key}>
                  <Small>{t.prompts[key]}</Small>
                  <Body>
                    {m.us.compare.you}: {w.mine?.[key]}
                  </Body>
                  <Body>
                    {partner}: {w.partner?.[key]}
                  </Body>
                </Card>
              ))}
              <Small>{t.agreementOptional}</Small>
              <Field
                label={m.us.agreement.titleLabel}
                value={title}
                onChangeText={setTitle}
                maxLength={120}
              />
              <Field
                label={m.us.agreement.bodyLabel}
                value={body}
                onChangeText={setBody}
                multiline
                maxLength={2000}
              />
              <Button label={t.complete} onPress={() => void complete()} busy={busy} />
            </>
          )}
        </>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Screen>
  );
}
