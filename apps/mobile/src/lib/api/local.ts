import {
  CONSENT_VERSION,
  consentGranteeForScope,
  FREE_LIMITS,
  freeEntitlementState,
  principles,
  type ConsentChange,
  type ConsentEntry,
  type ConsentLedger,
  type ConsentScope,
  type Lesson,
  type Locale,
} from "@sova/shared";
import { config } from "../config";
import type { KeyValueStore } from "../storage";
import { answerCache, checkinAsk } from "../../learn/ai-cache";
import { agentReply } from "../../learn/coach-bridge";
import type {
  CheckinEntry,
  CheckinResult,
  CoachResult,
  ExpectationAnswerData,
  LessonProgress,
  MeApi,
  MemoryItem,
  ProfileData,
  ThreadData,
} from "./types";

interface LocalData {
  profile: ProfileData | null;
  expectations: ExpectationAnswerData[];
  progress: LessonProgress[];
  checkins: CheckinEntry[];
  threads: (ThreadData & { lastMessageAt: string })[];
  memory: MemoryItem[];
  /** Append-only consent history, mirroring the server ledger in development. */
  consent: ConsentEntry[];
  coachToday: { day: string; count: number };
}

const empty = (): LocalData => ({
  profile: null,
  expectations: [],
  progress: [],
  checkins: [],
  threads: [],
  memory: [],
  consent: [],
  coachToday: { day: "", count: 0 },
});

export const LOCAL_DAILY_LIMIT = FREE_LIMITS.coachMessagesPerDay;
const CANNED_REPLY =
  "(Development mode: this reply is scripted.) That sounds important. What happened, in your own words?";

const today = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);

function addDays(day: string, delta: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function streakOf(days: string[], on: string): number {
  const set = new Set(days);
  let day = set.has(on) ? on : addDays(on, -1);
  let n = 0;
  while (set.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

const id = () =>
  "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );

/** Lesson stand-ins built from the principles, for running with no backend. */
export function localLessons(): Lesson[] {
  return principles.map((p) => ({
    id: `00000000-0000-4000-9000-${String(p.number).padStart(12, "0")}`,
    position: p.number,
    title: p.title,
    body: `${p.meaning}.\n\n## Try this\n${p.exercise}.`,
    version: 1,
    published: true,
    language: "en" as Locale,
  }));
}

/**
 * The Me data on this device only, for development with no Supabase project. The coach
 * replies with a scripted line, streamed word by word like the real one.
 */
export class LocalApi implements MeApi {
  readonly kind = "development" as const;

  constructor(
    private readonly storage: KeyValueStore,
    private readonly userId: string,
    private readonly delayMs = 30,
  ) {}

  private get key() {
    return `sova.dev-data.${this.userId}`;
  }

  private async load(): Promise<LocalData> {
    const raw = await this.storage.getItem(this.key);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Partial<LocalData>) } : empty();
  }

  private async update<T>(fn: (data: LocalData) => T): Promise<T> {
    const data = await this.load();
    const result = fn(data);
    await this.storage.setItem(this.key, JSON.stringify(data));
    return result;
  }

  async getProfile() {
    return (await this.load()).profile;
  }

  async saveProfile(profile: ProfileData) {
    await this.update((d) => void (d.profile = profile));
  }

  async getExpectations() {
    return (await this.load()).expectations;
  }

  async saveExpectation(answer: ExpectationAnswerData) {
    await this.update((d) => {
      d.expectations = [...d.expectations.filter((a) => a.area !== answer.area), answer];
    });
  }

  async getLessons() {
    return localLessons();
  }

  async getLessonProgress() {
    return (await this.load()).progress;
  }

  async saveLessonProgress(
    lessonId: string,
    patch: { answer?: string | null; reflection?: string | null; completed?: boolean },
  ) {
    await this.update((d) => {
      const current = d.progress.find((p) => p.lessonId === lessonId) ?? {
        lessonId,
        answer: null,
        reflection: null,
        completedAt: null,
      };
      const next: LessonProgress = {
        lessonId,
        answer: patch.answer === undefined ? current.answer : patch.answer,
        reflection: patch.reflection === undefined ? current.reflection : patch.reflection,
        completedAt:
          patch.completed === undefined
            ? current.completedAt
            : patch.completed
              ? (current.completedAt ?? new Date().toISOString())
              : null,
      };
      d.progress = [...d.progress.filter((p) => p.lessonId !== lessonId), next];
    });
  }

  async getCheckins() {
    const d = await this.load();
    const on = today();
    const checkins = [...d.checkins].sort((a, b) => b.day.localeCompare(a.day));
    return {
      today: on,
      checkins: checkins.slice(0, 30),
      streak: streakOf(
        checkins.map((c) => c.day),
        on,
      ),
      doneToday: checkins[0]?.day === on,
    };
  }

  async checkIn(mood: number, note: string | null): Promise<CheckinResult> {
    const on = today();
    // The coach's reply comes from the answer cache: same mood band and tags as someone
    // before means the same reply, at once. The note itself never leaves this device.
    const answer = await answerCache(this.storage).respond(checkinAsk(mood, note, on));
    return this.update((d) => {
      if (d.checkins.some((c) => c.day === on))
        return { ok: false, error: "already_checked_in" } as const;
      const reply = answer.text;
      d.checkins.push({ day: on, mood, note, reply });
      return {
        ok: true,
        reply,
        day: on,
        streak: streakOf(
          d.checkins.map((c) => c.day),
          on,
        ),
      } as const;
    });
  }

  async getThreads() {
    return [...(await this.load()).threads]
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
      .map(({ id: threadId, lastMessageAt, stopped }) => ({
        id: threadId,
        lastMessageAt,
        stopped,
      }));
  }

  async deleteThread(threadId: string) {
    await this.update((d) => void (d.threads = d.threads.filter((t) => t.id !== threadId)));
  }

  async getThread(threadId: string) {
    const thread = (await this.load()).threads.find((t) => t.id === threadId);
    return thread ? { id: thread.id, stopped: thread.stopped, messages: thread.messages } : null;
  }

  async sendCoachMessage(
    message: string,
    threadId: string | null,
    onDelta: (text: string) => void,
  ): Promise<CoachResult> {
    const data = await this.load();
    const on = today();
    const used = data.coachToday.day === on ? data.coachToday.count : 0;
    if (used >= LOCAL_DAILY_LIMIT)
      return {
        ok: false,
        error: "daily_limit",
        text: "We've talked a lot today. The coach resets at midnight.",
      };
    if (threadId && !data.threads.some((t) => t.id === threadId))
      return { ok: false, error: "try_again" };

    // The coach agent answers when it's running; otherwise the scripted reply.
    const earlier = data.threads.find((t) => t.id === threadId)?.messages ?? [];
    const reply =
      (await agentReply(
        message,
        earlier.slice(-6).map((m) => ({
          role: m.role === "member" ? ("user" as const) : ("assistant" as const),
          content: m.text,
        })),
      )) ?? CANNED_REPLY;
    for (const word of reply.split(/(?<= )/)) {
      await new Promise((r) => setTimeout(r, this.delayMs));
      onDelta(word);
    }
    return this.update((d) => {
      let thread = d.threads.find((t) => t.id === threadId);
      if (!thread) {
        thread = { id: id(), stopped: false, messages: [], lastMessageAt: "" };
        d.threads.push(thread);
      }
      thread.messages.push(
        { id: id(), role: "member", text: message },
        { id: id(), role: "coach", text: reply },
      );
      thread.lastMessageAt = new Date().toISOString();
      d.coachToday = { day: on, count: used + 1 };
      return {
        ok: true,
        threadId: thread.id,
        stopped: false,
        remaining: LOCAL_DAILY_LIMIT - used - 1,
      } as const;
    });
  }

  async getEntitlements() {
    // Development only: no server, no grants, and the scripted Us surface is
    // on so it can be worked on. Store builds never reach this code.
    const d = await this.load();
    const used = d.coachToday.day === today() ? d.coachToday.count : 0;
    const state = freeEntitlementState({
      usEnabled: true,
      matchEnabled: config.matchEnabled,
      paywallEnabled: false,
    });
    state.limits.coachMessagesUsedToday = used;
    state.limits.coachMessagesRemaining = Math.max(0, LOCAL_DAILY_LIMIT - used);
    return state;
  }

  async getConsent(): Promise<ConsentLedger> {
    const history = [...(await this.load()).consent].reverse();
    const seen = new Set<string>();
    const current = history.flatMap((entry) => {
      const key = `${entry.scope}:${entry.granteeType}:${entry.granteeId ?? ""}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ ...entry, granted: entry.action === "granted" }];
    });
    return { current, history };
  }

  async setConsent(scope: ConsentScope, granted: boolean, change: Partial<ConsentChange> = {}) {
    return this.update((d) => {
      const entry: ConsentEntry = {
        id: id(),
        scope,
        granteeType: change.granteeType ?? consentGranteeForScope[scope],
        granteeId: change.granteeId ?? null,
        action: granted ? "granted" : "revoked",
        version: change.version ?? CONSENT_VERSION,
        source: change.source ?? "settings",
        createdAt: new Date().toISOString(),
      };
      d.consent.push(entry);
      return entry;
    });
  }

  async getMemory() {
    return (await this.load()).memory;
  }

  async forgetMemory(memoryId: string) {
    await this.update((d) => void (d.memory = d.memory.filter((m) => m.id !== memoryId)));
  }

  async getSafetyNotes() {
    return [];
  }

  async dismissSafetyNote() {}

  async getReflections() {
    return [];
  }

  async exportData() {
    return { exportedAt: new Date().toISOString(), ...(await this.load()) };
  }

  async deleteAccount() {
    await this.storage.removeItem(this.key);
  }

  async registerPushToken() {}
  async unregisterPushToken() {}
}
