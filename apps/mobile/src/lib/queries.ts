import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useApi, useMatchApi, useUsApi, type MatchApi, type MeApi, type UsApi } from "./api";

/** Queries run only once signed in (`enabled`), so the service is always there. */
function need(api: MeApi | null): MeApi {
  if (!api) throw new Error("Not signed in");
  return api;
}
import { useI18n } from "./i18n";

/** Query keys, so a screen can refresh what another one shows. */
export const keys = {
  profile: ["profile"],
  expectations: ["expectations"],
  checkins: ["checkins"],
  lessons: (locale: string) => ["lessons", locale],
  progress: ["lesson-progress"],
  threads: ["threads"],
  thread: (id: string) => ["thread", id],
  memory: ["memory"],
  consent: ["consent"],
  entitlements: ["entitlements"],
  safetyNotes: ["safety-notes"],
  reflections: ["reflections"],
} as const;

export function useProfile() {
  const api = useApi();
  return useQuery({
    queryKey: keys.profile,
    queryFn: () => need(api).getProfile(),
    enabled: !!api,
  });
}

export function useExpectations() {
  const api = useApi();
  return useQuery({
    queryKey: keys.expectations,
    queryFn: () => need(api).getExpectations(),
    enabled: !!api,
  });
}

export function useCheckins() {
  const api = useApi();
  return useQuery({
    queryKey: keys.checkins,
    queryFn: () => need(api).getCheckins(),
    enabled: !!api,
  });
}

export function useLessons() {
  const api = useApi();
  const { locale } = useI18n();
  return useQuery({
    queryKey: keys.lessons(locale),
    queryFn: () => need(api).getLessons(locale),
    enabled: !!api,
  });
}

export function useLessonProgress() {
  const api = useApi();
  return useQuery({
    queryKey: keys.progress,
    queryFn: () => need(api).getLessonProgress(),
    enabled: !!api,
  });
}

export function useThreads() {
  const api = useApi();
  return useQuery({
    queryKey: keys.threads,
    queryFn: () => need(api).getThreads(),
    enabled: !!api,
  });
}

/**
 * Plan, launch flags and coach usage. Until this loads (or if it fails),
 * gated surfaces stay hidden: flags read as off, never on.
 */
export function useEntitlements() {
  const api = useApi();
  return useQuery({
    queryKey: keys.entitlements,
    queryFn: () => need(api).getEntitlements(),
    enabled: !!api,
  });
}

export function useConsent() {
  const api = useApi();
  return useQuery({
    queryKey: keys.consent,
    queryFn: () => need(api).getConsent(),
    enabled: !!api,
  });
}

export function useMemory() {
  const api = useApi();
  return useQuery({ queryKey: keys.memory, queryFn: () => need(api).getMemory(), enabled: !!api });
}

export function useSafetyNotes() {
  const api = useApi();
  return useQuery({
    queryKey: keys.safetyNotes,
    queryFn: () => need(api).getSafetyNotes(),
    enabled: !!api,
  });
}

export function useReflections() {
  const api = useApi();
  return useQuery({
    queryKey: keys.reflections,
    queryFn: () => need(api).getReflections(),
    enabled: !!api,
  });
}

// Us ------------------------------------------------------------------------------------

export const usKeys = {
  space: ["us", "space"],
  topic: (id: string) => ["us", "topic", id],
  compare: ["us", "compare"],
  weekly: ["us", "weekly"],
  invite: (token: string) => ["us", "invite", token],
} as const;

function needUs(api: UsApi | null): UsApi {
  if (!api) throw new Error("Not signed in");
  return api;
}

export function useSpace() {
  const api = useUsApi();
  return useQuery({
    queryKey: usKeys.space,
    queryFn: () => needUs(api).getSpace(),
    enabled: !!api,
  });
}

export function useTopic(id: string) {
  const api = useUsApi();
  return useQuery({
    queryKey: usKeys.topic(id),
    queryFn: () => needUs(api).getTopic(id),
    enabled: !!api,
  });
}

export function useComparison() {
  const api = useUsApi();
  return useQuery({
    queryKey: usKeys.compare,
    queryFn: () => needUs(api).getComparison(),
    enabled: !!api,
  });
}

export function useWeekly() {
  const api = useUsApi();
  return useQuery({
    queryKey: usKeys.weekly,
    queryFn: () => needUs(api).getWeekly(),
    enabled: !!api,
  });
}

/**
 * Keeps every Us screen in step with the partner's phone: Realtime says something changed
 * in the space, and the screens refetch through the server function.
 */
export function useSpaceLive(spaceId: string | undefined) {
  const api = useUsApi();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!api || !spaceId) return;
    return api.subscribe(spaceId, () => {
      void queryClient.invalidateQueries({ queryKey: ["us"] });
    });
  }, [api, spaceId, queryClient]);
}

// Match -----------------------------------------------------------------------------------

export const matchKeys = {
  status: ["match", "status"],
  suggestions: ["match", "suggestions"],
  conversation: (id: string) => ["match", "conversation", id],
} as const;

function needMatch(api: MatchApi | null): MatchApi {
  if (!api) throw new Error("Match is off");
  return api;
}

export function useMatchStatus() {
  const api = useMatchApi();
  return useQuery({
    queryKey: matchKeys.status,
    queryFn: () => needMatch(api).getStatus(),
    enabled: !!api,
  });
}

export function useSuggestions(enabled: boolean) {
  const api = useMatchApi();
  return useQuery({
    queryKey: matchKeys.suggestions,
    queryFn: () => needMatch(api).getSuggestions(),
    enabled: !!api && enabled,
  });
}

export function useMatchConversation(id: string) {
  const api = useMatchApi();
  return useQuery({
    queryKey: matchKeys.conversation(id),
    queryFn: () => needMatch(api).getConversation(id),
    enabled: !!api && !!id,
  });
}

/** Refetches Match screens when a suggestion or conversation changes on either phone. */
export function useMatchLive() {
  const api = useMatchApi();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!api) return;
    return api.subscribe(() => {
      void queryClient.invalidateQueries({ queryKey: ["match"] });
    });
  }, [api, queryClient]);
}
