import type { AuthResult, AuthService, Session } from "./types";
import type { KeyValueStore } from "../storage";

export const DEV_CODE = "123456";
const KEY = "surrender.dev-session";

/** Stable fake user id per phone number, so data survives a sign-out locally. */
function devUserId(phone: string): string {
  const digits = phone.replace(/\D/g, "").padStart(12, "0").slice(-12);
  return `00000000-0000-4000-8000-${digits}`;
}

/**
 * A development login that needs no SMS provider. Any Indian mobile number works
 * with code 123456. It is used only when no Supabase project is configured.
 */
export class DevAuth implements AuthService {
  readonly kind = "development" as const;
  private listeners = new Set<(s: Session | null) => void>();
  private pending = new Set<string>();

  constructor(private readonly storage: KeyValueStore) {}

  async getSession(): Promise<Session | null> {
    const raw = await this.storage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  }

  async sendCode(phone: string): Promise<AuthResult> {
    this.pending.add(phone);
    return { ok: true };
  }

  async verifyCode(phone: string, code: string): Promise<AuthResult> {
    if (!this.pending.has(phone) || code !== DEV_CODE) return { ok: false, error: "invalid_code" };
    this.pending.delete(phone);
    const session: Session = { userId: devUserId(phone), phone, accessToken: "development" };
    await this.storage.setItem(KEY, JSON.stringify(session));
    this.emit(session);
    return { ok: true };
  }

  async signOut() {
    await this.storage.removeItem(KEY);
    this.emit(null);
  }

  onChange(listener: (s: Session | null) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(session: Session | null) {
    for (const l of this.listeners) l(session);
  }
}
