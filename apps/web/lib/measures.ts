import type { Gate1Counts } from "./store/types";

export type MeasureKey =
  "signups" | "quizCompletion" | "partneredInvite" | "invitedSignup" | "women";

export interface Measure {
  key: MeasureKey;
  /** A count, or a ratio from 0 to 1. Null when there is nothing to divide by yet. */
  value: number | null;
  kind: "count" | "ratio";
  target: number;
  passing: boolean;
}

const ratio = (part: number, whole: number) => (whole === 0 ? null : part / whole);

/** The five Gate 1 measures and their pass marks, from docs/05-launch-and-validation.md. */
export function gate1Measures(c: Gate1Counts): Measure[] {
  const rows: Omit<Measure, "passing">[] = [
    { key: "signups", value: c.signups, kind: "count", target: 1000 },
    {
      key: "quizCompletion",
      value: ratio(c.quiz_completions, c.quiz_starts),
      kind: "ratio",
      target: 0.6,
    },
    {
      key: "partneredInvite",
      value: ratio(c.partnered_who_invited, c.partnered_signups),
      kind: "ratio",
      target: 0.3,
    },
    {
      key: "invitedSignup",
      value: ratio(c.invited_signups, c.invites_sent),
      kind: "ratio",
      target: 0.4,
    },
    { key: "women", value: ratio(c.women, c.signups), kind: "ratio", target: 0.4 },
  ];
  return rows.map((r) => ({ ...r, passing: r.value !== null && r.value >= r.target }));
}

export function formatMeasure(value: number | null, kind: Measure["kind"]): string {
  if (value === null) return "–";
  return kind === "ratio" ? `${Math.round(value * 100)}%` : value.toLocaleString("en-IN");
}
