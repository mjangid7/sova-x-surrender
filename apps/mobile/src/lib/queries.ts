import { useQuery } from "@tanstack/react-query";
import { useApi, type MeApi } from "./api";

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
