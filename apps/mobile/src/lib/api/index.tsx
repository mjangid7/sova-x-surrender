import { useMemo } from "react";
import { assertDevFallbackAllowed, config } from "../config";
import { supabase, useAuth } from "../auth";
import { storage } from "../storage";
import { LocalApi } from "./local";
import { RemoteApi } from "./remote";
import type { MeApi } from "./types";
import { LocalMatchApi } from "./match-local";
import { RemoteMatchApi } from "./match-remote";
import type { MatchApi } from "./match-types";
import { LocalUsApi } from "./us-local";
import { RemoteUsApi } from "./us-remote";
import type { UsApi } from "./us-types";

export type * from "./types";
export type * from "./us-types";
export type * from "./match-types";
export { LocalUsApi } from "./us-local";
export { LocalMatchApi } from "./match-local";

/** The Me data service for the signed-in member, or null while signed out. */
export function useApi(): MeApi | null {
  const { session } = useAuth();
  const userId = session?.userId ?? null;
  return useMemo(() => {
    if (!userId) return null;
    if (supabase && config.supabase) return new RemoteApi(supabase, config.supabase.url);
    assertDevFallbackAllowed(config, "The local Me API (scripted coach)");
    return new LocalApi(storage, userId);
  }, [userId]);
}

/** The shared space service for the signed-in member, or null while signed out. */
export function useUsApi(): UsApi | null {
  const { session } = useAuth();
  const userId = session?.userId ?? null;
  return useMemo(() => {
    if (!userId) return null;
    if (supabase && config.supabase) return new RemoteUsApi(supabase, config.supabase.url);
    assertDevFallbackAllowed(config, "The local Us API (scripted mediator)");
    return new LocalUsApi(storage, userId);
  }, [userId]);
}

/** Match for the signed-in member, or null while signed out or when Match is switched off. */
export function useMatchApi(): MatchApi | null {
  const { session } = useAuth();
  const userId = session?.userId ?? null;
  return useMemo(() => {
    if (!userId || !config.matchEnabled) return null;
    if (supabase && config.supabase) return new RemoteMatchApi(supabase, config.supabase.url);
    assertDevFallbackAllowed(config, "The local Match API");
    return new LocalMatchApi(storage, userId, new LocalApi(storage, userId));
  }, [userId]);
}
