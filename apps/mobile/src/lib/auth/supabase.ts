import type { Session as SupabaseSession, SupabaseClient } from "@supabase/supabase-js";
import type { KeyValueStore } from "../storage";
import type { AuthResult, AuthService, Session } from "./types";

function toSession(s: SupabaseSession | null): Session | null {
  if (!s?.user.phone) return null;
  return {
    userId: s.user.id,
    phone: `+${s.user.phone.replace(/^\+/, "")}`,
    accessToken: s.access_token,
  };
}

const DEVICE_KEY = "sova.device-id";

/**
 * Phone login with one-time SMS codes. Sends and verifies go through the `auth`
 * server function (issue #7), which counts attempts per number and per device
 * and locks out repeated wrong codes; Supabase Auth still issues the session,
 * which is stored through the client as before.
 */
export class SupabaseAuth implements AuthService {
  readonly kind = "supabase" as const;

  constructor(
    private readonly client: SupabaseClient,
    private readonly supabaseUrl: string,
    private readonly anonKey: string,
    private readonly storage: KeyValueStore,
  ) {}

  async getSession() {
    const { data } = await this.client.auth.getSession();
    return toSession(data.session);
  }

  private async deviceId(): Promise<string> {
    const existing = await this.storage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id = `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    await this.storage.setItem(DEVICE_KEY, id);
    return id;
  }

  private async call(
    route: "send" | "verify",
    body: Record<string, string>,
  ): Promise<{ status: number; data: Record<string, unknown> } | null> {
    try {
      const res = await fetch(`${this.supabaseUrl}/functions/v1/auth/${route}`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          authorization: `Bearer ${this.anonKey}`,
          "content-type": "application/json",
          "x-device-id": await this.deviceId(),
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: res.status, data };
    } catch {
      return null;
    }
  }

  private failure(result: { status: number; data: Record<string, unknown> } | null): AuthResult {
    if (!result) return { ok: false, error: "network" };
    if (result.status === 429 || result.data.error === "rate_limited")
      return {
        ok: false,
        error: "rate_limited",
        retryAfterSeconds:
          typeof result.data.retry_after === "number" ? result.data.retry_after : undefined,
      };
    if (result.status >= 500) return { ok: false, error: "network" };
    return { ok: false, error: "invalid_code" };
  }

  async sendCode(phone: string): Promise<AuthResult> {
    const result = await this.call("send", { phone });
    return result?.status === 200 ? { ok: true } : this.failure(result);
  }

  async verifyCode(phone: string, code: string): Promise<AuthResult> {
    const result = await this.call("verify", { phone, code });
    if (result?.status !== 200) return this.failure(result);
    const access = result.data.access_token;
    const refresh = result.data.refresh_token;
    if (typeof access !== "string" || typeof refresh !== "string")
      return { ok: false, error: "network" };
    const { error } = await this.client.auth.setSession({
      access_token: access,
      refresh_token: refresh,
    });
    return error ? { ok: false, error: "network" } : { ok: true };
  }

  async signOut() {
    await this.client.auth.signOut();
  }

  onChange(listener: (s: Session | null) => void) {
    const { data } = this.client.auth.onAuthStateChange((_event, session) =>
      listener(toSession(session)),
    );
    return () => data.subscription.unsubscribe();
  }
}
