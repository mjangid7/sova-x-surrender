export interface Session {
  userId: string;
  /** E.164, for example +919876543210. */
  phone: string;
  accessToken: string;
}

export type AuthError = "invalid_code" | "rate_limited" | "network";

export type AuthResult = { ok: true } | { ok: false; error: AuthError; retryAfterSeconds?: number };

/** Phone login. Supabase in deployed builds, a development stand-in otherwise. */
export interface AuthService {
  readonly kind: "supabase" | "development";
  getSession(): Promise<Session | null>;
  sendCode(phone: string): Promise<AuthResult>;
  verifyCode(phone: string, code: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  onChange(listener: (session: Session | null) => void): () => void;
}
