import type { SupabaseClient } from "@supabase/supabase-js";
import { fetch as streamingFetch } from "expo/fetch";
import { entitlementState, type Lesson, type Locale } from "@sova/shared";
import { pickLanguage } from "./lessons";
import { sseParser } from "./sse";
import type {
  CheckinResult,
  ConsentChange,
  ConsentEntry,
  ConsentLedger,
  ConsentScope,
  CheckinsData,
  CoachResult,
  ExpectationAnswerData,
  LessonProgress,
  MeApi,
  MemoryItem,
  ProfileData,
  Reflection,
  SafetyNote,
  ThreadData,
  ThreadSummary,
} from "./types";
import { fetchWithRetry, writeHeaders } from "./write";

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly body: Record<string, unknown>,
  ) {
    super(`HTTP ${status}`);
  }
}

/** Supabase in deployed builds: core tables directly, private data through `me`. */
export class RemoteApi implements MeApi {
  readonly kind = "supabase" as const;
  private readonly functions: string;

  constructor(
    private readonly client: SupabaseClient,
    supabaseUrl: string,
  ) {
    this.functions = `${supabaseUrl}/functions/v1`;
  }

  private async token(): Promise<string> {
    const { data } = await this.client.auth.getSession();
    if (!data.session) throw new HttpError(401, { error: "unauthorised" });
    return data.session.access_token;
  }

  private async userId(): Promise<string> {
    const { data } = await this.client.auth.getSession();
    if (!data.session) throw new HttpError(401, { error: "unauthorised" });
    return data.session.user.id;
  }

  private async call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const response = await fetchWithRetry(`${this.functions}${path}`, {
      method: init.method ?? "GET",
      headers: {
        authorization: `Bearer ${await this.token()}`,
        "content-type": "application/json",
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) throw new HttpError(response.status, body);
    return body as T;
  }

  private core(table: string) {
    return this.client.schema("core").from(table);
  }

  async getProfile() {
    const { data, error } = await this.core("profiles")
      .select("display_name, date_of_birth, relationship_status, language, reminder_time, timezone")
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const row = data as ProfileData;
    return { ...row, reminder_time: row.reminder_time ? row.reminder_time.slice(0, 5) : null };
  }

  async saveProfile(profile: ProfileData) {
    const { error } = await this.core("profiles").upsert({ id: await this.userId(), ...profile });
    if (error) throw error;
  }

  async getExpectations() {
    const { data, error } = await this.core("expectation_answers").select(
      "area, stance, non_negotiable, note",
    );
    if (error) throw error;
    return (data ?? []) as ExpectationAnswerData[];
  }

  async saveExpectation(answer: ExpectationAnswerData) {
    const { error } = await this.core("expectation_answers").upsert({
      member_id: await this.userId(),
      ...answer,
    });
    if (error) throw error;
  }

  async getLessons(locale: Locale) {
    const { data, error } = await this.core("lessons")
      .select("id, position, title, body, version, published, language")
      .eq("published", true)
      .order("position");
    if (error) throw error;
    return pickLanguage((data ?? []) as Lesson[], locale);
  }

  async getLessonProgress() {
    return (await this.call<{ progress: LessonProgress[] }>("/me/lessons/progress")).progress;
  }

  async saveLessonProgress(
    lessonId: string,
    patch: { answer?: string | null; reflection?: string | null; completed?: boolean },
  ) {
    await this.call(`/me/lessons/${lessonId}/progress`, { method: "PUT", body: patch });
  }

  async getCheckins() {
    return this.call<CheckinsData>("/me/checkins?days=30");
  }

  async checkIn(mood: number, note: string | null): Promise<CheckinResult> {
    try {
      const r = await this.call<{ reply: string; streak: number; day: string }>("/me/checkins", {
        method: "POST",
        body: { mood, note },
      });
      return { ok: true, ...r };
    } catch (error) {
      if (error instanceof HttpError && error.status === 409) {
        const known = error.body.error;
        if (known === "under_review" || known === "already_checked_in")
          return { ok: false, error: known };
        return { ok: false, error: "try_again" };
      }
      return { ok: false, error: "try_again" };
    }
  }

  async deleteThread(id: string) {
    await this.call(`/me/coach/threads/${id}`, { method: "DELETE" });
  }

  async getThreads() {
    return (await this.call<{ threads: ThreadSummary[] }>("/me/coach/threads")).threads;
  }

  async getThread(id: string) {
    try {
      return await this.call<ThreadData>(`/me/coach/threads/${id}`);
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) return null;
      throw error;
    }
  }

  async sendCoachMessage(
    message: string,
    threadId: string | null,
    onDelta: (text: string, replace?: boolean) => void,
  ): Promise<CoachResult> {
    let response;
    try {
      response = await streamingFetch(`${this.functions}/me/coach`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${await this.token()}`,
          "content-type": "application/json",
          accept: "text/event-stream",
          ...writeHeaders("POST"),
        },
        body: JSON.stringify(threadId ? { message, threadId } : { message }),
      });
    } catch {
      return { ok: false, error: "try_again" };
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        kind?: string;
        text?: string;
        error?: string;
      };
      if (body.kind === "daily_limit" || body.kind === "paused" || body.kind === "under_18")
        return { ok: false, error: body.kind, text: body.text ?? "" };
      if (body.error === "thread_stopped") return { ok: false, error: "thread_stopped" };
      return { ok: false, error: "try_again" };
    }
    const reader = response.body?.getReader();
    if (!reader) return { ok: false, error: "try_again" };
    const parse = sseParser();
    const decoder = new TextDecoder();
    let thread: string | null = null;
    let done: { stopped: boolean; remaining: number } | null = null;
    for (;;) {
      const { value, done: finished } = await reader.read();
      if (finished) break;
      for (const event of parse(decoder.decode(value, { stream: true }))) {
        const data = event.data as Record<string, unknown>;
        if (event.event === "delta") onDelta(String(data.text ?? ""));
        else if (event.event === "replace") onDelta(String(data.text ?? ""), true);
        else if (event.event === "thread") thread = String(data.threadId);
        else if (event.event === "done")
          done = { stopped: data.stopped === true, remaining: Number(data.remaining ?? 0) };
        else if (event.event === "error") return { ok: false, error: "try_again" };
      }
    }
    if (thread && done) return { ok: true, threadId: thread, ...done };
    // The server sends the thread only after saving both messages, so a connection that
    // dropped after it lost nothing: report success rather than invite a duplicate resend.
    if (thread) return { ok: true, threadId: thread, stopped: false, remaining: null };
    return { ok: false, error: "try_again" };
  }

  async getEntitlements() {
    // Parsed against the shared contract: a malformed reply fails the query
    // and gated surfaces stay hidden, never the other way round.
    return entitlementState.parse(await this.call<unknown>("/me/entitlements"));
  }

  async getConsent() {
    return this.call<ConsentLedger>("/me/consent");
  }

  async setConsent(scope: ConsentScope, granted: boolean, change: Partial<ConsentChange> = {}) {
    const { entry } = await this.call<{ entry: ConsentEntry }>(
      `/me/consent/${scope}/${granted ? "grant" : "revoke"}`,
      { method: "POST", body: change },
    );
    return entry;
  }

  async getMemory() {
    return (await this.call<{ memory: MemoryItem[] }>("/me/memory")).memory;
  }

  async forgetMemory(id: string) {
    await this.call(`/me/memory/${id}`, { method: "DELETE" });
  }

  async getSafetyNotes() {
    return (await this.call<{ notes: SafetyNote[] }>("/me/safety-notes")).notes;
  }

  async dismissSafetyNote(id: string) {
    await this.call(`/me/safety-notes/${id}/seen`, { method: "POST" });
  }

  async getReflections() {
    return (await this.call<{ reflections: Reflection[] }>("/me/reflections")).reflections;
  }

  async exportData() {
    return this.call<unknown>("/me/export");
  }

  async deleteAccount() {
    await this.call("/account", { method: "DELETE" });
  }

  async registerPushToken(token: string, platform: "android" | "ios") {
    // A phone's token belongs to whoever is signed in on it now, so the server moves it
    // from any earlier member of this phone.
    const { error } = await this.client
      .schema("core")
      .rpc("claim_push_token", { new_token: token, new_platform: platform });
    if (error) throw error;
  }

  async unregisterPushToken(token: string) {
    const { error } = await this.core("push_tokens").delete().eq("token", token);
    if (error) throw error;
  }
}
