import { useMemo } from "react";
import { config } from "../config";
import { supabase, useAuth } from "../auth";
import { storage } from "../storage";
import { LocalApi } from "./local";
import { RemoteApi } from "./remote";
import type { MeApi } from "./types";
import { LocalUsApi } from "./us-local";
import { RemoteUsApi } from "./us-remote";
import type { UsApi } from "./us-types";

export type * from "./types";
export type * from "./us-types";
export { LocalUsApi } from "./us-local";

/** The Me data service for the signed-in member, or null while signed out. */
export function useApi(): MeApi | null {
  const { session } = useAuth();
  const userId = session?.userId ?? null;
  return useMemo(() => {
    if (!userId) return null;
    if (supabase && config.supabase) return new RemoteApi(supabase, config.supabase.url);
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
    return new LocalUsApi(storage, userId);
  }, [userId]);
}
