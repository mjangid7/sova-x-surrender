import type {
  ConsentChange,
  EntitlementState,
  ConsentEntry,
  ConsentLedger,
  ConsentScope,
  ExpectationArea,
  ExpectationStance,
  Lesson,
  Locale,
  RelationshipStatus,
} from "@sova/shared";

export interface ProfileData {
  display_name: string;
  date_of_birth: string;
  relationship_status: RelationshipStatus;
  language: Locale;
  reminder_time: string | null;
  timezone: string;
}

export type { ConsentChange, ConsentEntry, ConsentLedger, ConsentScope, EntitlementState };

export interface ExpectationAnswerData {
  area: ExpectationArea;
  stance: ExpectationStance;
  non_negotiable: boolean;
  note: string | null;
}

export interface CheckinEntry {
  day: string;
  mood: number;
  note: string | null;
  reply: string | null;
}

export interface CheckinsData {
  today: string;
  checkins: CheckinEntry[];
  streak: number;
  doneToday: boolean;
}

export type CheckinResult =
  | { ok: true; reply: string; streak: number; day: string }
  | { ok: false; error: "already_checked_in" | "try_again" | "under_review" };

export interface ThreadSummary {
  id: string;
  lastMessageAt: string;
  stopped: boolean;
}

export interface ChatLine {
  id: string;
  role: "member" | "coach";
  text: string;
}

export interface ThreadData {
  id: string;
  stopped: boolean;
  messages: ChatLine[];
}

export type CoachResult =
  /** remaining is null when the connection dropped after the reply was saved. */
  | { ok: true; threadId: string; stopped: boolean; remaining: number | null }
  /** The daily limit, or a restricted account: a fixed message and no model call. */
  | { ok: false; error: "daily_limit" | "paused" | "under_18"; text: string }
  | { ok: false; error: "try_again" | "thread_stopped" };

export interface LessonProgress {
  lessonId: string;
  answer: string | null;
  reflection: string | null;
  completedAt: string | null;
}

export interface MemoryItem {
  id: string;
  kind: "goal" | "commitment" | "fact";
  content: string;
  status: "active" | "kept";
}

export interface SafetyNote {
  id: string;
  category: "unsafe_mediation" | "self_harm" | string;
}

export interface Reflection {
  period: string;
  text: string;
}

/**
 * Everything the Me screens need. In deployed builds it talks to Supabase (core tables
 * directly, everything private through the `me` server function); in development it is
 * a local stand-in, so the app runs with no backend at all.
 */
export interface MeApi {
  readonly kind: "supabase" | "development";
  getProfile(): Promise<ProfileData | null>;
  saveProfile(profile: ProfileData): Promise<void>;
  getExpectations(): Promise<ExpectationAnswerData[]>;
  saveExpectation(answer: ExpectationAnswerData): Promise<void>;
  getLessons(locale: Locale): Promise<Lesson[]>;
  getLessonProgress(): Promise<LessonProgress[]>;
  saveLessonProgress(
    lessonId: string,
    patch: { answer?: string | null; reflection?: string | null; completed?: boolean },
  ): Promise<void>;
  getCheckins(): Promise<CheckinsData>;
  checkIn(mood: number, note: string | null): Promise<CheckinResult>;
  getThreads(): Promise<ThreadSummary[]>;
  getThread(id: string): Promise<ThreadData | null>;
  /** Deletes one coach conversation for good. */
  deleteThread(id: string): Promise<void>;
  sendCoachMessage(
    message: string,
    threadId: string | null,
    /** replace: the text replaces what streamed so far (a fixed reply after a refusal). */
    onDelta: (text: string, replace?: boolean) => void,
  ): Promise<CoachResult>;
  /**
   * The member's plan, launch flags and today's coach usage, from the server
   * (GET /me/entitlements). Gated surfaces hide when their flag is off; the
   * server refuses them regardless of what the app shows.
   */
  getEntitlements(): Promise<EntitlementState>;
  /** Current consent state (absence means off) and recent history, from the ledger. */
  getConsent(): Promise<ConsentLedger>;
  /** Appends a grant or revocation to the consent ledger. */
  setConsent(
    scope: ConsentScope,
    granted: boolean,
    change?: Partial<ConsentChange>,
  ): Promise<ConsentEntry>;
  getMemory(): Promise<MemoryItem[]>;
  forgetMemory(id: string): Promise<void>;
  getSafetyNotes(): Promise<SafetyNote[]>;
  dismissSafetyNote(id: string): Promise<void>;
  getReflections(): Promise<Reflection[]>;
  /** Needs a login from the last ten minutes. */
  exportData(): Promise<unknown>;
  /** Needs a login from the last ten minutes. */
  deleteAccount(): Promise<void>;
  registerPushToken(token: string, platform: "android" | "ios"): Promise<void>;
  /** Stops notifications to this phone for the signed-in member. */
  unregisterPushToken(token: string): Promise<void>;
}
