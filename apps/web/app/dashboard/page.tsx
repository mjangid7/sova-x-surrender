import type { Metadata } from "next";
import { format } from "@surrender/shared";
import { isFounder, needsCode } from "@/lib/dashboard";
import { t } from "@/lib/i18n";
import { formatMeasure, gate1Measures } from "@/lib/measures";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

const FOUR_WEEKS = 28 * 24 * 60 * 60 * 1000;

/** The founder's Gate 1 dashboard. Live from the database, no manual work. */
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const m = await t();
  if (!(await isFounder())) {
    const { error } = await searchParams;
    return (
      <main>
        <h1>{m.dashboard.title}</h1>
        <form action="/api/dashboard" method="post">
          <label className="field">
            <span>{m.dashboard.password}</span>
            <input type="password" name="password" required autoComplete="current-password" />
          </label>
          {needsCode() && (
            <label className="field">
              <span>{m.dashboard.code}</span>
              <input
                type="text"
                name="code"
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
              />
            </label>
          )}
          {error && (
            <p role="alert" className="error">
              {error === "wait" ? m.dashboard.tooMany : m.dashboard.wrongPassword}
            </p>
          )}
          <button className="button" type="submit">
            {m.dashboard.signIn}
          </button>
        </form>
      </main>
    );
  }

  const since = new Date(Date.now() - FOUR_WEEKS);
  const [counts, headlines] = await Promise.all([store().gate1(since), store().headlines(since)]);
  const measures = gate1Measures(counts);
  return (
    <main className="wide">
      <h1>{m.dashboard.title}</h1>
      <form action="/api/dashboard/sign-out" method="post">
        <button className="button" type="submit">
          {m.dashboard.signOut}
        </button>
      </form>
      <table>
        <thead>
          <tr>
            <th scope="col">{m.dashboard.measure}</th>
            <th scope="col">{m.dashboard.value}</th>
            <th scope="col">{m.dashboard.target}</th>
            <th scope="col">{m.dashboard.status}</th>
          </tr>
        </thead>
        <tbody>
          {measures.map((row) => (
            <tr key={row.key}>
              <th scope="row">{m.dashboard[row.key]}</th>
              <td>{formatMeasure(row.value, row.kind)}</td>
              <td>{formatMeasure(row.target, row.kind)}</td>
              <td className={row.passing ? "pass" : "fail"}>
                {row.passing ? m.dashboard.pass : m.dashboard.fail}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>{m.dashboard.headlines}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">{m.dashboard.headline}</th>
            <th scope="col">{m.dashboard.views}</th>
            <th scope="col">{m.dashboard.signups}</th>
            <th scope="col">{m.dashboard.rate}</th>
          </tr>
        </thead>
        <tbody>
          {headlines.map((h) => (
            <tr key={h.headline_variant}>
              <th scope="row">
                {m.headlines[h.headline_variant as keyof typeof m.headlines] ?? h.headline_variant}
              </th>
              <td>{h.views}</td>
              <td>{h.signups}</td>
              <td>{formatMeasure(h.views ? h.signups / h.views : null, "ratio")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="footnote">
        {format(m.dashboard.updated, {
          time: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
        })}
      </p>
    </main>
  );
}
