import Link from "next/link";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Track } from "@/components/Track";
import { locale, t } from "@/lib/i18n";
import { headlineForRender } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export default async function Home() {
  const m = await t();
  const variant = await headlineForRender();
  const headline = m.headlines[variant as keyof typeof m.headlines] ?? m.headlines.a;
  return (
    <main>
      <Track kind="landing_view" variant={variant} />
      <LanguageSwitch current={await locale()} back="/" label={m.common.language} />
      <p className="wordmark">{m.brand}</p>
      <h1>{headline}</h1>
      <p className="lede">{m.landing.lede}</p>
      <ul className="points">
        <li>{m.landing.pointPrivate}</li>
        <li>{m.landing.pointAgreements}</li>
        <li>{m.landing.pointMediator}</li>
      </ul>
      <div className="actions">
        <Link className="button" href="/quiz">
          {m.landing.startQuiz}
        </Link>
        <Link className="button button-quiet" href="/join">
          {m.landing.joinWaitlist}
        </Link>
      </div>
      <p className="footnote">{m.landing.footnote}</p>
    </main>
  );
}
