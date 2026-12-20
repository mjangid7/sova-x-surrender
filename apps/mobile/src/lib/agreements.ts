import type { Agreement } from "@/lib/api/us-types";

/** Today in India, as YYYY-MM-DD, the calendar review dates are kept in. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

/** The agreement is in force and its review date has come. */
export function isDueForReview(a: Agreement, today = todayInIndia()): boolean {
  return (
    (a.status === "active" || a.status === "needs_change") &&
    a.reviewOn !== null &&
    a.reviewOn <= today
  );
}

/** What, if anything, this agreement is waiting for from me. */
export function agreementAsk(
  a: Agreement,
  today = todayInIndia(),
): "accept" | "proposal" | "review" | null {
  if (a.status === "ended") return null;
  if (a.status === "draft") return a.acceptedByMe ? null : "accept";
  if (a.proposal && !a.proposal.byMe) return "proposal";
  if (isDueForReview(a, today) && !(a.myReview ?? null)) return "review";
  return null;
}

/** Review days left until the current review date, kept within the allowed 7 to 90. */
export function reviewDaysFrom(reviewOn: string | null, today = todayInIndia()): number {
  if (!reviewOn) return 21;
  const days = Math.round((Date.parse(reviewOn) - Date.parse(today)) / 86_400_000);
  return Math.min(90, Math.max(7, days));
}
