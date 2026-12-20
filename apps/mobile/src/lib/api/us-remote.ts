import type { SupabaseClient } from "@supabase/supabase-js";
import { fetch as streamingFetch } from "expo/fetch";
import { sseParser } from "./sse";
import type {
  Agreement,
  Comparison,
  Invite,
  InvitePreview,
  Result,
  SharedFlag,
  SpaceData,
  TopicData,
  Turn,
  TurnResult,
  UsApi,
  UsError,
  Weekly,
} from "./us-types";
import { fetchWithRetry, writeHeaders } from "./write";

/** The shared space through the `us` server function, with Realtime as the change signal. */
let channelCount = 0;

export class RemoteUsApi implements UsApi {
  readonly kind = "supabase" as const;
  private readonly base: string;

  constructor(
    private readonly client: SupabaseClient,
    supabaseUrl: string,
  ) {
    this.base = `${supabaseUrl}/functions/v1/us`;
  }

  private async token(): Promise<string> {
    const { data } = await this.client.auth.getSession();
    if (!data.session) throw new Error("Not signed in");
    return data.session.access_token;
  }

  private async request(path: string, method = "GET", body?: unknown) {
    const response = await fetchWithRetry(`${this.base}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${await this.token()}`,
        "content-type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: response.status, ok: response.ok, json };
  }

  private async result<T>(path: string, method = "GET", body?: unknown): Promise<Result<T>> {
    const r = await this.request(path, method, body);
    return r.ok
      ? { ok: true, value: r.json as T }
      : { ok: false, error: r.json as unknown as UsError };
  }

  private async must<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const r = await this.request(path, method, body);
    if (!r.ok) throw new Error(String(r.json.error ?? r.status));
    return r.json as T;
  }

  private async stream(
    path: string,
    body: unknown,
    onDelta: (text: string) => void,
    knownTopic: string | null,
  ): Promise<TurnResult> {
    let response;
    try {
      response = await streamingFetch(`${this.base}${path}`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${await this.token()}`,
          "content-type": "application/json",
          accept: "text/event-stream",
          ...writeHeaders("POST"),
        },
        body: JSON.stringify(body ?? {}),
      });
    } catch {
      return { ok: false, error: { error: "try_again" } };
    }
    if (!response.ok) {
      const error = (await response.json().catch(() => ({ error: "try_again" }))) as UsError;
      return { ok: false, error };
    }
    const reader = response.body?.getReader();
    if (!reader) return { ok: false, error: { error: "try_again" } };
    const parse = sseParser();
    const decoder = new TextDecoder();
    let topicId = knownTopic;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      for (const event of parse(decoder.decode(value, { stream: true }))) {
        const data = (event.data ?? {}) as Record<string, unknown>;
        if (event.event === "topic") topicId = String(data.topicId);
        else if (event.event === "delta") onDelta(String(data.text ?? ""));
        else if (event.event === "flag")
          return { ok: false, flag: data as unknown as SharedFlag, topicId };
        else if (event.event === "error")
          return { ok: false, error: { error: String(data.error ?? "try_again") }, topicId };
        else if (event.event === "done")
          return {
            ok: true,
            topicId: topicId ?? "",
            step: (data.step as number | null) ?? null,
            turn: (data.turn as Turn) ?? null,
            agreementId: (data.agreementId as string | null) ?? null,
          };
      }
    }
    return { ok: false, error: { error: "try_again" }, topicId };
  }

  getSpace() {
    return this.must<SpaceData>("/space");
  }
  createInvite(message?: string) {
    return this.result<Invite>("/invites", "POST", message ? { message } : {});
  }
  async previewInvite(token: string) {
    const r = await this.request(`/invites/${encodeURIComponent(token)}`);
    return r.ok ? (r.json as unknown as InvitePreview) : null;
  }
  acceptInvite(token: string) {
    return this.result<{ spaceId: string }>(`/invites/${encodeURIComponent(token)}/accept`, "POST");
  }
  async leaveSpace() {
    await this.must("/space/leave", "POST");
  }
  getComparison() {
    return this.must<Comparison>("/compare");
  }
  async setCompareConsent(agree: boolean) {
    await this.must("/compare/agree", agree ? "POST" : "DELETE");
  }
  openTopic(input: Parameters<UsApi["openTopic"]>[0], onDelta: (text: string) => void) {
    return this.stream("/topics", input, onDelta, null);
  }
  async getTopic(id: string) {
    const r = await this.request(`/topics/${id}`);
    return r.ok ? (r.json as unknown as TopicData) : null;
  }
  sendTopicMessage(id: string, message: string, onDelta: (text: string) => void) {
    return this.stream(`/topics/${id}/messages`, { message }, onDelta, id);
  }
  continueTopic(id: string, onDelta: (text: string) => void) {
    return this.stream(`/topics/${id}/continue`, {}, onDelta, id);
  }
  async setTopicStatus(id: string, action: "resume" | "close") {
    await this.must(`/topics/${id}/${action}`, "POST");
  }
  createAgreement(input: { title: string; body: string; reviewInDays: number; topicId?: string }) {
    return this.result<Agreement>("/agreements", "POST", input);
  }
  agreementAction(id: string, action: "accept" | "decline" | "end") {
    return this.result<{ status: "draft" | "active" | "needs_change" | "ended" }>(
      `/agreements/${id}/${action}`,
      "POST",
    );
  }
  editAgreement(id: string, input: { title: string; body: string; reviewInDays: number }) {
    return this.result<unknown>(`/agreements/${id}`, "PUT", input);
  }
  async reviewAgreement(id: string, outcome: "working" | "needs_change") {
    await this.must(`/agreements/${id}/review`, "POST", { outcome });
  }
  async sendAppreciation(body: string) {
    const r = await this.request("/appreciations", "POST", { body });
    if (r.ok) return { ok: true as const };
    return {
      ok: false as const,
      ...(r.json.flag
        ? { flag: r.json.flag as SharedFlag }
        : { error: r.json as unknown as UsError }),
    };
  }
  getWeekly() {
    return this.result<Weekly>("/weekly");
  }
  scheduleWeekly(at: Date) {
    return this.result<unknown>("/weekly/schedule", "PUT", { at: at.toISOString() });
  }
  async answerWeekly(answers: Parameters<UsApi["answerWeekly"]>[0]) {
    const r = await this.request("/weekly/answers", "PUT", answers);
    if (r.ok) return { ok: true as const };
    return {
      ok: false as const,
      ...(r.json.flag
        ? { flag: r.json.flag as SharedFlag }
        : { error: r.json as unknown as UsError }),
    };
  }
  completeWeekly(agreement?: { title: string; body: string; reviewInDays: number }) {
    return this.result<unknown>("/weekly/complete", "POST", agreement ? { agreement } : {});
  }

  subscribe(spaceId: string, onChange: () => void) {
    // Each screen gets its own channel. With one shared name, the client hands back the
    // channel another screen already opened, and closing either screen closed both.
    const channel = this.client.channel(`space:${spaceId}:${++channelCount}`);
    for (const table of [
      "topics",
      "topic_messages",
      "agreements",
      "appreciations",
      "weekly_checkins",
      "space_members",
    ])
      channel.on(
        "postgres_changes",
        { event: "*", schema: "shared", table, filter: `space_id=eq.${spaceId}` },
        onChange,
      );
    channel.on(
      "postgres_changes",
      { event: "UPDATE", schema: "shared", table: "spaces", filter: `id=eq.${spaceId}` },
      onChange,
    );
    channel.subscribe();
    return () => {
      void this.client.removeChannel(channel);
    };
  }
}
