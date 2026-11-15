import { useMemo } from "react";
import { config } from "../config";
import { supabase, useAuth } from "../auth";
import { storage } from "../storage";
import { LocalApi } from "./local";
import { RemoteApi } from "./remote";
import type { MeApi } from "./types";

export type * from "./types";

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
