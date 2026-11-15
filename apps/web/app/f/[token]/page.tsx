import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { expectationAreas, format, type Messages } from "@surrender/shared";
import { config } from "@/lib/config";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

interface FamilyProfile {
  firstName: string;
  age: number;
  city: string | null;
  about: string | null;
  verified: boolean;
  expectations: Record<string, string>;
}

/** Reads the shared profile through the `match` function. Null when the link is not live. */
async function load(token: string): Promise<FamilyProfile | null> {
  const supabase = config().supabase;
  if (!supabase) return null;
  try {
    const response = await fetch(
      `${supabase.url}/functions/v1/match/family/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    return response.ok ? ((await response.json()) as FamilyProfile) : null;
  } catch {
    return null;
  }
}

function stanceLabel(m: Messages, stance: string): string {
  const choices = m.quiz.choices as Record<string, { label: string } | undefined>;
  return choices[stance]?.label ?? stance;
}

/**
 * The view-only page a member's family sees, after the match agreed to share. No login,
 * no contact details, and the link stops working seven days after consent.
 */
export default async function FamilyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) notFound();
  const m = await t();
  const profile = await load(token);
  if (!profile)
    return (
      <main>
        <p className="wordmark">{m.brand}</p>
        <h1>{m.familyView.gone}</h1>
      </main>
    );
  const v = m.familyView;
  return (
    <main>
      <p className="wordmark">{m.brand}</p>
      <h1>
        {format(v.title, { name: profile.firstName, age: profile.age })}
        {profile.city ? `, ${profile.city.replace(/\b\w/g, (c) => c.toUpperCase())}` : ""}
      </h1>
      {profile.verified && <p className="lede">✓ {v.verified}</p>}
      {profile.about && (
        <section>
          <h2>{v.about}</h2>
          <p>{profile.about}</p>
        </section>
      )}
      <section>
        <h2>{v.expectations}</h2>
        <ul>
          {expectationAreas
            .filter((area) => profile.expectations[area])
            .map((area) => (
              <li key={area}>
                <strong>{m.quiz.areas[area]}:</strong>{" "}
                {stanceLabel(m, profile.expectations[area] as string)}
              </li>
            ))}
        </ul>
      </section>
      <p>{format(v.consent, { name: profile.firstName })}</p>
    </main>
  );
}
