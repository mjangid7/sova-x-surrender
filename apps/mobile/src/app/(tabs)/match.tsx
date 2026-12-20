import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, View } from "react-native";
import { format, type Messages } from "@surrender/shared";
import { Body, Button, Card, ErrorText, Heading, Screen, Small, Title } from "@/components/ui";
import { useMatchApi, type MatchCheck, type MatchStatus, type Suggestion } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useMatchLive, useMatchStatus, useSuggestions } from "@/lib/queries";
import { space } from "@/lib/theme";
import { withMatchGate } from "@/components/match-gate";

const ORDER: MatchCheck[] = [
  "age",
  "status",
  "expectations",
  "notRestricted",
  "verified",
  "profile",
  "membership",
  "cityOpen",
];

/** Match: what is left before the first suggestions, then this week's few. */
function Match() {
  const { m } = useI18n();
  const status = useMatchStatus();
  const suggestions = useSuggestions(!!status.data?.eligible);
  useMatchLive();

  if (!status.data)
    return (
      <Screen>
        <Title>{m.match.title}</Title>
        {status.isError && <ErrorText>{m.match.tryAgain}</ErrorText>}
      </Screen>
    );

  return (
    <Screen>
      <Title>{m.match.title}</Title>
      <Body muted>{m.match.intro}</Body>
      {status.data.eligible ? (
        <>
          <Heading>{m.match.weekly.title}</Heading>
          {suggestions.data?.ok === false && <ErrorText>{m.match.tryAgain}</ErrorText>}
          {suggestions.data?.ok && suggestions.data.value.length === 0 && (
            <Body muted>{m.match.weekly.empty}</Body>
          )}
          {suggestions.data?.ok &&
            suggestions.data.value.map((s) => <SuggestionCard key={s.id} s={s} m={m} />)}
          <Button
            label={m.match.profile.title}
            variant="quiet"
            onPress={() => router.push("/match/profile")}
          />
        </>
      ) : (
        <Checks status={status.data} m={m} />
      )}
    </Screen>
  );
}

function Checks({ status, m }: { status: MatchStatus; m: Messages }) {
  const api = useMatchApi();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = m.match.checks;

  async function verify() {
    if (!api) return;
    setBusy(true);
    setError(null);
    const started = await api.startVerification();
    setBusy(false);
    if (!started.ok) return setError(m.match.tryAgain);
    if (started.value.url) await Linking.openURL(started.value.url);
    await queryClient.invalidateQueries({ queryKey: ["match"] });
  }

  async function devVerify() {
    if (!api) return;
    const done = await api.completeDevVerification();
    if (!done.ok) setError(m.match.tryAgain);
    await queryClient.invalidateQueries({ queryKey: ["match"] });
  }

  const action: Partial<Record<MatchCheck, () => void>> = {
    expectations: () => router.push("/expectations"),
    profile: () => router.push("/match/profile"),
    membership: () => router.push("/match/membership"),
  };

  return (
    <Card>
      <Heading>{t.title}</Heading>
      {ORDER.map((check) => {
        const ok = status.checks[check];
        // An account under review is only mentioned when it applies.
        if (check === "notRestricted" && ok) return null;
        return (
          <View key={check} style={{ gap: space.xs }}>
            <Body>
              {ok ? "✓" : "○"} {t[check]}
            </Body>
            {!ok && action[check] && (
              <Button label={t[check]} variant="quiet" onPress={action[check]} />
            )}
            {!ok && check === "verified" && (
              <>
                <Small>
                  {status.verification === "pending" ? m.match.verifyPending : m.match.verifyDetail}
                </Small>
                <Button label={m.match.verify} onPress={() => void verify()} busy={busy} />
                {(api?.kind === "development" || status.verification === "pending") && (
                  <Button
                    label={m.match.verifyDev}
                    variant="quiet"
                    onPress={() => void devVerify()}
                  />
                )}
              </>
            )}
          </View>
        );
      })}
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}

function SuggestionCard({ s, m }: { s: Suggestion; m: Messages }) {
  const api = useMatchApi();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<"interested" | "pass" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = m.match.weekly;
  const areas = (list: Suggestion["fit"]["aligned"]) => list.map((a) => m.quiz.areas[a]).join(", ");

  async function respond(response: "interested" | "pass") {
    if (!api) return;
    setBusy(response);
    setError(null);
    const result = await api.respond(s.id, response);
    setBusy(null);
    if (!result.ok) setError(m.match.tryAgain);
    await queryClient.invalidateQueries({ queryKey: ["match"] });
    if (result.ok && result.value.conversationId)
      router.push(`/match/${result.value.conversationId}`);
  }

  return (
    <Card label={s.person.firstName}>
      {/* The fit comes first, before anything about the person. */}
      {s.fit.aligned.length > 0 && (
        <Body>
          {t.fit}: {areas(s.fit.aligned)}
        </Body>
      )}
      {s.fit.differing.length > 0 && (
        <Small>
          {t.differ}: {areas(s.fit.differing)}
        </Small>
      )}
      <Heading>
        {s.person.firstName}, {format(t.age, { age: s.person.age })}
      </Heading>
      <Small>
        {[
          m.me.onboarding.statuses[s.person.relationshipStatus as "single"] ??
            s.person.relationshipStatus,
          s.person.city?.replace(/\b\w/g, (c) => c.toUpperCase()),
          s.person.verified ? `✓ ${t.verified}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </Small>
      {s.person.about && <Body>{s.person.about}</Body>}
      {s.mutual && s.conversationId ? (
        <>
          <Body>{t.mutual}</Body>
          <Button label={t.open} onPress={() => router.push(`/match/${s.conversationId}`)} />
        </>
      ) : s.myResponse === "interested" ? (
        <Small>{t.waiting}</Small>
      ) : s.myResponse === "pass" ? (
        <Small>{t.passed}</Small>
      ) : (
        <View style={{ gap: space.sm }}>
          <Button
            label={t.interested}
            onPress={() => void respond("interested")}
            busy={busy === "interested"}
          />
          <Button
            label={t.pass}
            variant="quiet"
            onPress={() => void respond("pass")}
            busy={busy === "pass"}
          />
        </View>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}

export default withMatchGate(Match);
