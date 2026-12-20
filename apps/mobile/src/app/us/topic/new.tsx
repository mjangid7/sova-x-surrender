import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { expectationAreas, type ExpectationArea } from "@surrender/shared";
import { PlanPrompt, SharedLine, usErrorText } from "@/components/us";
import { Body, Button, ErrorText, Field, Screen } from "@/components/ui";
import { useUsApi, type UsError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { config } from "@/lib/config";
import { CoolingPanel, needsCooling } from "@/preview/topic-assist";
import { useAskForNotifications } from "@/components/push-setup";

/** Opening a topic: what it is about, and the opener's side (step 1). */
export default function NewTopic() {
  const { area } = useLocalSearchParams<{ area?: string }>();
  const { m } = useI18n();
  const t = m.us.topic;
  const api = useUsApi();
  const askForNotifications = useAskForNotifications();
  const queryClient = useQueryClient();
  const fromArea = expectationAreas.includes(area as ExpectationArea)
    ? (area as ExpectationArea)
    : undefined;
  const [title, setTitle] = useState(fromArea ? m.quiz.areas[fromArea] : "");
  const [message, setMessage] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<UsError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Preview: a heated opening waits for the cooling-off step, seen only by the writer.
  const [cooling, setCooling] = useState<string | null>(null);

  async function start(override?: string) {
    if (!api) return;
    const opening = (override ?? message).trim();
    if (config.previewEnabled && override === undefined && needsCooling(opening)) {
      setCooling(opening);
      return;
    }
    setCooling(null);
    setError(null);
    setNotice(null);
    let text = "";
    setStreaming("");
    const result = await api.openTopic(
      { title: title.trim(), message: opening, ...(fromArea ? { area: fromArea } : {}) },
      (delta) => {
        text += delta;
        setStreaming(text);
      },
    );
    setStreaming(null);
    void queryClient.invalidateQueries({ queryKey: ["us"] });
    if (result.ok) {
      // So the opener hears when their partner has answered.
      await askForNotifications();
      return router.replace(`/us/topic/${result.topicId}`);
    }
    if (result.flag) return setNotice(result.flag.text);
    // The topic was saved before the mediator failed: open it, where Retry carries on,
    // rather than leave the couple on a form that would start a second topic.
    if (result.topicId) return router.replace(`/us/topic/${result.topicId}`);
    setError(result.error);
  }

  return (
    <Screen>
      <PageHero title={t.newTitle} who="shared" />
      <Field label={t.titleLabel} value={title} onChangeText={setTitle} maxLength={120} />
      <Field
        label={t.messageLabel}
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={2000}
      />
      {streaming !== null && (
        <SharedLine author="mediator" who={t.mediator} text={streaming || "…"} live />
      )}
      {notice && <Body>{notice}</Body>}
      {error && error.error !== "plan_required" && <ErrorText>{usErrorText(m, error)}</ErrorText>}
      <PlanPrompt m={m} error={error} />
      {cooling !== null && (
        <CoolingPanel
          draft={cooling}
          onSend={(text) => void start(text)}
          onEdit={() => setCooling(null)}
        />
      )}
      {cooling === null && (
        <Button
          label={t.start}
          onPress={() => void start()}
          busy={streaming !== null}
          disabled={!title.trim() || !message.trim()}
        />
      )}
    </Screen>
  );
}
