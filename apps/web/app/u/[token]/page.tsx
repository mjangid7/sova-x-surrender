import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

/** Store or beta-testing links for the app, when set (APP_ANDROID_URL, APP_IOS_URL). https only. */
function appStoreLinks(): { android: string | null; ios: string | null } {
  const https = (v: string | undefined) => (v && /^https:\/\/[^\s"<>]+$/.test(v) ? v : null);
  return { android: https(process.env.APP_ANDROID_URL), ios: https(process.env.APP_IOS_URL) };
}

/**
 * Where a partner's in-app invitation link lands. The token is handed to the app; the
 * website never looks it up, so it learns nothing about the couple.
 */
export default async function PartnerInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) notFound();
  const m = await t();
  const stores = appStoreLinks();
  return (
    <main>
      <p className="wordmark">{m.brand}</p>
      <h1>{m.invite.appLandingTitle}</h1>
      <p className="lede">{m.invite.appLandingDetail}</p>
      <div className="actions">
        <a className="button" href={`surrender://invite/${token}`}>
          {m.invite.openApp}
        </a>
        <a className="button button-quiet" href={`/app/invite/${token}`}>
          {m.invite.openInBrowser}
        </a>
      </div>
      <p>{m.invite.noApp}</p>
      {(stores.android || stores.ios) && (
        <div className="actions">
          {stores.android && (
            <a className="button button-quiet" href={stores.android}>
              {m.invite.getAndroid}
            </a>
          )}
          {stores.ios && (
            <a className="button button-quiet" href={stores.ios}>
              {m.invite.getIos}
            </a>
          )}
        </div>
      )}
    </main>
  );
}
