import type { QuizAnswers, QuizSummary, WaitlistSignup } from "@surrender/shared";

export type SiteEventKind = "landing_view" | "quiz_start" | "quiz_complete";

export interface QuizResultRecord {
  share_code: string;
  summary: QuizSummary;
  display_name: string | null;
}

export interface Gate1Counts {
  signups: number;
  quiz_starts: number;
  quiz_completions: number;
  partnered_signups: number;
  partnered_who_invited: number;
  invites_sent: number;
  invited_signups: number;
  women: number;
}

export interface HeadlineCounts {
  headline_variant: string;
  views: number;
  signups: number;
}

export interface NewSignup extends Omit<WaitlistSignup, "invited_by"> {
  relationship: "single" | "partnered";
  language: "en" | "hi";
  invite_code: string | null;
  result_code: string | null;
}

/** Everything the website stores. Supabase in deployed environments, memory locally. */
export interface SiteStore {
  recordEvent(kind: SiteEventKind, visitorId: string, variant: string): Promise<void>;
  saveQuizResult(input: {
    share_code: string;
    visitor_id: string;
    headline_variant: string;
    answers: QuizAnswers;
    summary: QuizSummary;
    display_name: string | null;
  }): Promise<void>;
  getQuizResult(shareCode: string): Promise<QuizResultRecord | null>;
  /** Returns the new waitlist id, or null when the contact is already on the list. */
  addSignup(signup: NewSignup): Promise<string | null>;
  createInvite(fromWaitlistId: string, code: string): Promise<void>;
  /** Marks the invite opened and returns the inviter's quiz name, if they gave one. */
  openInvite(code: string): Promise<{ exists: boolean; inviterName: string | null }>;
  gate1(since: Date): Promise<Gate1Counts>;
  headlines(since: Date): Promise<HeadlineCounts[]>;
}
