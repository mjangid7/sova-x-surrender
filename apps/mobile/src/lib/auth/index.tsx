import { createClient } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { config } from "../config";
import { storage } from "../storage";
import { identify } from "../telemetry";
import { DevAuth } from "./dev";
import { SupabaseAuth } from "./supabase";
import type { AuthService, Session } from "./types";

export type * from "./types";

export const supabase = config.supabase
  ? createClient(config.supabase.url, config.supabase.anonKey, {
      auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    })
  : null;

function pickAuth(): AuthService {
  if (supabase && config.supabase)
    return new SupabaseAuth(supabase, config.supabase.url, config.supabase.anonKey, storage);
  // readConfig already refuses a store build without Supabase; this is the second lock.
  if (!config.devLoginAllowed) throw new Error("The development login is off in this build");
  return new DevAuth(storage);
}

export const auth: AuthService = pickAuth();

interface AuthState {
  /** undefined while the stored session is loading. */
  session: Session | null | undefined;
  service: AuthService;
}

const AuthContext = createContext<AuthState>({ session: undefined, service: auth });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void auth.getSession().then((s) => active && setSession(s));
    const unsubscribe = auth.onChange((s) => setSession(s));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  // Crash reports and analytics follow the member's random id, never the phone number.
  const memberId = session === undefined ? undefined : (session?.userId ?? null);
  useEffect(() => {
    if (memberId !== undefined) identify(memberId);
  }, [memberId]);
  const value = useMemo(() => ({ session, service: auth }), [session]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
