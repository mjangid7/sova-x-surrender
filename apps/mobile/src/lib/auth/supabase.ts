import type {
  AuthError as SupabaseAuthError,
  Session as SupabaseSession,
  SupabaseClient,
} from "@supabase/supabase-js";
import type { AuthError, AuthResult, AuthService, Session } from "./types";

function toSession(s: SupabaseSession | null): Session | null {
  if (!s?.user.phone) return null;
  return {
    userId: s.user.id,
    phone: `+${s.user.phone.replace(/^\+/, "")}`,
    accessToken: s.access_token,
  };
}

function toError(error: SupabaseAuthError): AuthError {
  if (error.status === 429) return "rate_limited";
  if (error.status === undefined || error.status === 0 || error.name === "AuthRetryableFetchError")
    return "network";
  return "invalid_code";
}

/** Phone login with one-time SMS codes through Supabase Auth. */
export class SupabaseAuth implements AuthService {
  readonly kind = "supabase" as const;

  constructor(private readonly client: SupabaseClient) {}

  async getSession() {
    const { data } = await this.client.auth.getSession();
    return toSession(data.session);
  }

  async sendCode(phone: string): Promise<AuthResult> {
    const { error } = await this.client.auth.signInWithOtp({ phone, options: { channel: "sms" } });
    return error ? { ok: false, error: toError(error) } : { ok: true };
  }

  async verifyCode(phone: string, code: string): Promise<AuthResult> {
    const { error } = await this.client.auth.verifyOtp({ phone, token: code, type: "sms" });
    return error ? { ok: false, error: toError(error) } : { ok: true };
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
