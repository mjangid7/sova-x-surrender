import { randomUUID } from "node:crypto";
import type {
  Gate1Counts,
  HeadlineCounts,
  NewSignup,
  QuizResultRecord,
  SiteEventKind,
  SiteStore,
} from "./types";
import type { QuizAnswers, QuizSummary } from "@surrender/shared";

interface Signup extends NewSignup {
  id: string;
  invited_by: string | null;
  created_at: Date;
}

/**
 * An in-memory store with the same behaviour as the database, for local
 * development without Supabase and for tests. Data is lost on restart.
 */
export class MemoryStore implements SiteStore {
  events: { kind: SiteEventKind; visitor_id: string; variant: string; at: Date }[] = [];
  results: {
    share_code: string;
    visitor_id: string;
    headline_variant: string;
    answers: QuizAnswers;
    summary: QuizSummary;
    display_name: string | null;
    waitlist_id: string | null;
  }[] = [];
  signups: Signup[] = [];
  invites: { id: string; code: string; from: string; at: Date; opened: Date | null }[] = [];

  async recordEvent(kind: SiteEventKind, visitorId: string, variant: string) {
    if (this.events.some((e) => e.kind === kind && e.visitor_id === visitorId)) return;
    this.events.push({ kind, visitor_id: visitorId, variant, at: new Date() });
  }

  async saveQuizResult(input: Parameters<SiteStore["saveQuizResult"]>[0]) {
    this.results.push({ ...input, waitlist_id: null });
  }

  async getQuizResult(shareCode: string): Promise<QuizResultRecord | null> {
    const r = this.results.find((x) => x.share_code === shareCode);
    return r
      ? { share_code: r.share_code, summary: r.summary, display_name: r.display_name }
      : null;
  }

  async addSignup(signup: NewSignup) {
    if (this.signups.some((s) => s.contact.toLowerCase() === signup.contact.toLowerCase())) {
      return null;
    }
    const invite = this.invites.find((i) => i.code === signup.invite_code);
    const id = randomUUID();
    this.signups.push({ ...signup, id, invited_by: invite?.id ?? null, created_at: new Date() });
    const result = this.results.find((r) => r.share_code === signup.result_code);
    if (result && !result.waitlist_id) result.waitlist_id = id;
    return id;
  }

  async createInvite(fromWaitlistId: string, code: string) {
    this.invites.push({
      id: randomUUID(),
      code,
      from: fromWaitlistId,
      at: new Date(),
      opened: null,
    });
  }

  async openInvite(code: string) {
    const invite = this.invites.find((i) => i.code === code);
    if (!invite) return { exists: false, inviterName: null };
    invite.opened ??= new Date();
    const name = this.results.find((r) => r.waitlist_id === invite.from)?.display_name ?? null;
    return { exists: true, inviterName: name };
  }

  async gate1(since: Date): Promise<Gate1Counts> {
    const signups = this.signups.filter((s) => s.created_at >= since);
    const events = this.events.filter((e) => e.at >= since);
    const partnered = signups.filter((s) => s.relationship === "partnered");
    const inviters = new Set(this.invites.map((i) => i.from));
    return {
      signups: signups.length,
      quiz_starts: events.filter((e) => e.kind === "quiz_start").length,
      quiz_completions: events.filter((e) => e.kind === "quiz_complete").length,
      partnered_signups: partnered.length,
      partnered_who_invited: partnered.filter((s) => inviters.has(s.id)).length,
      invites_sent: this.invites.filter((i) => i.at >= since).length,
      invited_signups: signups.filter((s) => s.invited_by).length,
      women: signups.filter((s) => s.gender === "woman").length,
    };
  }

  async headlines(since: Date): Promise<HeadlineCounts[]> {
    const variants = [
      ...new Set(
        this.events.filter((e) => e.kind === "landing_view" && e.at >= since).map((e) => e.variant),
      ),
    ].sort();
    return variants.map((v) => ({
      headline_variant: v,
      views: this.events.filter(
        (e) => e.kind === "landing_view" && e.variant === v && e.at >= since,
      ).length,
      signups: this.signups.filter((s) => s.headline_variant === v && s.created_at >= since).length,
    }));
  }
}
