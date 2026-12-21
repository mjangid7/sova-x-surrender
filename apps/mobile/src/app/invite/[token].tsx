import { PageHero } from "@/components/page";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { format } from "@sova/shared";
import { Body, Button, ErrorText, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useUsApi } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useEntitlements, usKeys } from "@/lib/queries";
import { storage } from "@/lib/storage";
import { PENDING_INVITE } from "@/lib/invite";
import { useAskForNotifications } from "@/components/push-setup";

/**
 * Where a partner's invitation link lands (sova://invite/<token>, or the website's
 * /u/<token> page handing over to the app). Joining needs a signed-in member.
 */
export default function AcceptInvite() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { m } = useI18n();
  const t = m.us.accept;
  const { session } = useAuth();
  const api = useUsApi();
  const queryClient = useQueryClient();
  const askForNotifications = useAskForNotifications();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const entitlements = useEntitlements();
  const preview = useQuery({
    queryKey: usKeys.invite(token ?? ""),
    queryFn: () => (api && token ? api.previewInvite(token) : null),
    enabled: !!api && !!token,
  });

  useEffect(() => {
    if (!token) return;
    if (session) void storage.removeItem(PENDING_INVITE);
    else void storage.setItem(PENDING_INVITE, token);
  }, [session, token]);

  if (!session)
    return (
      <Screen>
        <PageHero title={t.titleAnonymous} intro={t.detail} />
        <Button label={m.app.getStarted} onPress={() => router.replace("/welcome")} />
      </Screen>
    );

  // Us opens in Phase 2 (us_enabled flag): say so plainly instead of
  // failing the join. The invitation stays stored for when it opens.
  if (!entitlements.isLoading && entitlements.data?.flags.usEnabled !== true)
    return (
      <Screen>
        <PageHero title={m.us.notAvailable.title} intro={m.us.notAvailable.detail} />
        <Button label={m.app.tabs.today} onPress={() => router.replace("/today")} />
      </Screen>
    );

  const p = preview.data;
  const name = p?.inviterName;
  const unusable =
    preview.isFetched && !p
      ? t.notFound
      : p?.state === "expired"
        ? t.expired
        : p?.state === "used"
          ? t.used
          : p?.state === "closed"
            ? t.closed
            : null;

  async function join() {
    if (!api || !token) return;
    setBusy(true);
    const result = await api.acceptInvite(token);
    setBusy(false);
    if (result.ok) {
      await queryClient.invalidateQueries({ queryKey: ["us"] });
      // So the partner hears when it's their turn or an agreement is waiting.
      await askForNotifications();
      router.replace("/(tabs)/us");
      return;
    }
    const e = result.error.error;
    setError(
      e === "invite_expired"
        ? t.expired
        : e === "invite_used"
          ? t.used
          : e === "invite_closed"
            ? t.closed
            : e === "own_invite"
              ? t.own
              : e === "already_paired"
                ? t.alreadyPaired
                : m.us.tryAgain,
    );
  }

  return (
    <Screen>
      <PageHero title={name ? format(t.title, { name }) : t.titleAnonymous} />
      {p?.message ? <Body>“{p.message}”</Body> : null}
      <Body>{t.detail}</Body>
      {unusable ? <ErrorText>{unusable}</ErrorText> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {!unusable && <Button label={t.join} onPress={() => void join()} busy={busy} disabled={!p} />}
    </Screen>
  );
}
