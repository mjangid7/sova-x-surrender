import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  MatchApi,
  MatchConversation,
  MatchFlag,
  MatchResult,
  MatchStatus,
  ReportReason,
  Suggestion,
} from "./match-types";
import { fetchWithRetry } from "./write";

/** Match through the `match` server function, with Realtime as the change signal. */
export class RemoteMatchApi implements MatchApi {
  readonly kind = "supabase" as const;
  private readonly base: string;

  constructor(
    private readonly client: SupabaseClient,
    supabaseUrl: string,
  ) {
    this.base = `${supabaseUrl}/functions/v1/match`;
  }

  private async request(path: string, method = "GET", body?: unknown) {
    const { data } = await this.client.auth.getSession();
    if (!data.session) throw new Error("Not signed in");
    try {
      const response = await fetchWithRetry(`${this.base}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${data.session.access_token}`,
          "content-type": "application/json",
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return { ok: response.ok, json };
    } catch {
      return { ok: false, json: { error: "try_again" } as Record<string, unknown> };
    }
  }

  private async result<T>(path: string, method = "GET", body?: unknown): Promise<MatchResult<T>> {
    const r = await this.request(path, method, body);
    return r.ok
      ? { ok: true, value: r.json as T }
      : { ok: false, error: String(r.json.error ?? "try_again") };
  }

  async getStatus() {
    const r = await this.request("/status");
    if (!r.ok) throw new Error(String(r.json.error ?? "try_again"));
    return r.json as unknown as MatchStatus;
  }
  saveProfile(profile: Parameters<MatchApi["saveProfile"]>[0]) {
    return this.result<unknown>("/profile", "PUT", profile);
  }
  startVerification() {
    return this.result<{ url: string; development: boolean }>("/verification", "POST");
  }
  completeDevVerification() {
    return this.result<unknown>("/verification/dev-complete", "POST");
  }
  async getSuggestions(): Promise<MatchResult<Suggestion[]>> {
    const r = await this.result<{ suggestions: Suggestion[] }>("/suggestions");
    return r.ok ? { ok: true, value: r.value.suggestions } : r;
  }
  respond(id: string, response: "interested" | "pass") {
    return this.result<{ conversationId: string | null }>(`/suggestions/${id}/respond`, "POST", {
      response,
    });
  }
  async getConversation(id: string) {
    const r = await this.request(`/conversations/${id}`);
    return r.ok ? (r.json as unknown as MatchConversation) : null;
  }
  async sendMessage(id: string, message: string) {
    const r = await this.request(`/conversations/${id}/messages`, "POST", { message });
    if (r.ok) return { ok: true as const };
    if (typeof r.json.kind === "string")
      return { ok: false as const, flag: r.json.kind as MatchFlag };
    return { ok: false as const, error: String(r.json.error ?? "try_again") };
  }
  becomeCouple(id: string) {
    return this.result<{ waiting?: boolean; spaceId?: string }>(
      `/conversations/${id}/couple`,
      "POST",
    );
  }
  block(suggestionId: string) {
    return this.result<unknown>("/block", "POST", { suggestionId });
  }
  report(suggestionId: string, reason: ReportReason) {
    return this.result<unknown>("/report", "POST", { suggestionId, reason });
  }
  requestFamilyLink(suggestionId: string) {
    return this.result<{ url: string }>("/family-links", "POST", { suggestionId });
  }
  consentFamilyLink(linkId: string, consent: boolean) {
    return this.result<unknown>(`/family-links/${linkId}/consent`, "POST", { consent });
  }

  subscribe(onChange: () => void) {
    // Row-level security limits these to the member's own suggestions and conversations.
    const channel = this.client.channel(`match:${Math.random().toString(36).slice(2)}`);
    for (const table of ["suggestions", "conversations", "messages"])
      channel.on("postgres_changes", { event: "*", schema: "match", table }, onChange);
    channel.subscribe();
    return () => {
      void this.client.removeChannel(channel);
    };
  }
}
