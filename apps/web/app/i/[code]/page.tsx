import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "@surrender/shared";
import { t } from "@/lib/i18n";
import { store } from "@/lib/store";
import { RememberInvite } from "./RememberInvite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

/** Where an invited partner lands. */
export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(code)) notFound();
  const invite = await store().openInvite(code);
  if (!invite.exists) notFound();
  const m = await t();
  return (
    <main>
      <RememberInvite code={code} />
      <p className="wordmark">{m.brand}</p>
      <h1>
        {invite.inviterName
          ? format(m.invite.landingTitle, { name: invite.inviterName })
          : m.invite.landingTitleAnonymous}
      </h1>
      <p className="lede">{m.invite.landingDetail}</p>
      <div className="actions">
        <Link className="button" href="/quiz">
          {m.landing.startQuiz}
        </Link>
        <Link className="button button-quiet" href="/join">
          {m.landing.joinWaitlist}
        </Link>
      </div>
    </main>
  );
}
