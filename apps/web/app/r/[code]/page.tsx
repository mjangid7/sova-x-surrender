import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { format } from "@surrender/shared";
import { config } from "@/lib/config";
import { RESULT_COOKIE } from "@/lib/cookies";
import { t } from "@/lib/i18n";
import { store } from "@/lib/store";
import { ShareBox } from "./ShareBox";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false } };

/** A quiz result. It shows the style and counts only, never an answer. */
export default async function ResultPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[A-Za-z0-9_-]{10,32}$/.test(code)) notFound();
  const result = await store().getQuizResult(code);
  if (!result) notFound();
  const m = await t();
  const owned = ((await cookies()).get(RESULT_COOKIE)?.value ?? "").split(",").includes(code);
  const s = result.summary;
  const style = m.result.styles[s.style];
  return (
    <main>
      <p className="eyebrow">
        {owned || !result.display_name
          ? m.result.title
          : format(m.result.sharedTitle, { name: result.display_name })}
      </p>
      <h1>{style.name}</h1>
      <p className="lede">{style.detail}</p>
      <div className="card">
        <p>
          {format(m.result.counts, {
            shared: s.shared_areas,
            lead: s.lead_areas,
            partner: s.partner_areas,
          })}
        </p>
        <p>{format(m.result.nonNegotiables, { count: s.non_negotiables })}</p>
        <p>{m.result.emotional[s.emotional]}</p>
      </div>
      {owned ? (
        <>
          <ShareBox
            url={`${config().siteUrl}/r/${code}`}
            heading={m.result.shareHeading}
            detail={m.result.shareDetail}
            copy={m.result.copyLink}
            copied={m.result.copied}
          />
          <div className="actions">
            <Link className="button" href="/join">
              {m.result.joinCta}
            </Link>
          </div>
        </>
      ) : (
        <div className="actions">
          <Link className="button" href="/quiz">
            {m.result.takeYours}
          </Link>
        </div>
      )}
    </main>
  );
}
