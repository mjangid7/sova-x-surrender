import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { format } from "@surrender/shared";
import { usErrorText } from "@/components/us";
import { Button, Choice, ErrorText, Field, Screen, Small } from "@/components/ui";
import { useUsApi } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { space } from "@/lib/theme";

const REVIEW_OPTIONS = [14, 21, 30, 60] as const;

/** An agreement written by hand. It is in force only when both accept it. */
export default function NewAgreement() {
  const { m } = useI18n();
  const t = m.us.agreement;
  const api = useUsApi();
  const queryClient = useQueryClient();
  // A topic can hand over its title when the couple writes the agreement themselves.
  const params = useLocalSearchParams<{ title?: string; topicId?: string }>();
  const [title, setTitle] = useState(
    typeof params.title === "string" ? params.title.slice(0, 120) : "",
  );
  const [body, setBody] = useState("");
  const [days, setDays] = useState<number>(21);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function propose() {
    if (!api) return;
    setBusy(true);
    const result = await api.createAgreement({
      title: title.trim(),
      body: body.trim(),
      reviewInDays: days,
      ...(typeof params.topicId === "string" ? { topicId: params.topicId } : {}),
    });
    setBusy(false);
    if (!result.ok) return setError(usErrorText(m, result.error));
    await queryClient.invalidateQueries({ queryKey: ["us"] });
    router.replace(`/us/agreement/${result.value.id}`);
  }

  return (
    <Screen>
      <PageHero title={t.newTitle} who="shared" />
      <Field label={t.titleLabel} value={title} onChangeText={setTitle} maxLength={120} />
      <Field label={t.bodyLabel} value={body} onChangeText={setBody} multiline maxLength={2000} />
      <Small>{t.reviewIn}</Small>
      <View style={{ gap: space.sm }}>
        {REVIEW_OPTIONS.map((d) => (
          <Choice
            key={d}
            label={format(t.days, { days: d })}
            selected={days === d}
            onPress={() => setDays(d)}
          />
        ))}
      </View>
      {error && <ErrorText>{error}</ErrorText>}
      <Button
        label={t.propose}
        onPress={() => void propose()}
        busy={busy}
        disabled={!title.trim() || !body.trim()}
      />
    </Screen>
  );
}
