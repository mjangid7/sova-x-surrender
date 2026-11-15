import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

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
      <div className="actions">
        <Link className="button button-quiet" href="/join">
          {m.landing.joinWaitlist}
        </Link>
      </div>
    </main>
  );
}
