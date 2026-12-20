import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { config } from "@/lib/config";
import { supabase, useAuth } from "@/lib/auth";
import { storage } from "@/lib/storage";
import {
  emptyMeta,
  pushWithRetry,
  reconcile,
  RemoteState,
  type Doc,
  type SyncMeta,
} from "@/lib/state-sync";
import { initialPreview, type PreviewState } from "./content";

/**
 * The app's own state: the super app preview's sample data, plus what the member set up
 * (gender, situation, check-ups, growth notes, saved stories…). It is kept on this device,
 * and when signed in to Supabase it is also kept, encrypted, on the server (`/me/state`),
 * so it follows the member to a new phone. In development it stays on the device only.
 */
const KEY = "surrender.preview.v1";
const META_KEY = "surrender.preview.sync.v1";
/** Wait this long after the last change before sending, so a burst of taps is one save. */
const SEND_AFTER_MS = 2500;

interface PreviewContext {
  state: PreviewState;
  update(change: (state: PreviewState) => PreviewState): void;
  reset(): void;
  /**
   * Removes this phone's copy without sending anything, for signing out or deleting the
   * account: the next member of this phone starts clean.
   */
  forget(): Promise<void>;
}

const Context = createContext<PreviewContext>({
  state: initialPreview(),
  update: () => undefined,
  reset: () => undefined,
  forget: async () => undefined,
});

const fromDoc = (doc: Doc): PreviewState => ({
  ...initialPreview(),
  ...(doc as Partial<PreviewState>),
});

/**
 * Production guard (kill-list audit, issue #3): when preview is disabled — always the
 * case in staging/production builds — the provider does not mount at all, so sample
 * state is neither loaded from this device nor synced to the server. usePreview()
 * then returns the inert default context above.
 */
export function PreviewProvider({ children }: { children: ReactNode }) {
  if (!config.previewEnabled) return <>{children}</>;
  return <PreviewProviderInner>{children}</PreviewProviderInner>;
}

function PreviewProviderInner({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PreviewState>(initialPreview);
  const [loaded, setLoaded] = useState(false);
  const { session } = useAuth();
  const member = session?.userId ?? null;
  const remote = useMemo(
    () =>
      supabase && config.supabase && member ? new RemoteState(supabase, config.supabase.url) : null,
    [member],
  );
  const meta = useRef<SyncMeta>(emptyMeta);
  // Set while a change came from the server or from loading, so it isn't sent straight back.
  const quiet = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(state);
  latest.current = state;

  const saveMeta = (next: SyncMeta) => {
    meta.current = next;
    void storage.setItem(META_KEY, JSON.stringify(next)).catch(() => undefined);
  };

  useEffect(() => {
    void Promise.all([storage.getItem(KEY), storage.getItem(META_KEY)])
      .then(([saved, savedMeta]) => {
        if (savedMeta) meta.current = { ...emptyMeta, ...(JSON.parse(savedMeta) as SyncMeta) };
        if (!saved) return;
        const parsed = JSON.parse(saved) as Partial<PreviewState>;
        if (parsed.version === initialPreview().version)
          setState({ ...initialPreview(), ...parsed });
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  /** Sends this phone's copy now. Failures leave it marked unsent, for the next try. */
  const send = useMemo(
    () => async () => {
      if (!remote || !member || !meta.current.dirty) return;
      try {
        const sent = latest.current as unknown as Doc;
        const saved = await pushWithRetry(remote, sent, meta.current.version);
        // Anything changed while sending stays unsent.
        saveMeta({
          member,
          version: saved.version,
          dirty: (latest.current as unknown as Doc) !== sent,
        });
        if (saved.data !== sent) {
          quiet.current = true;
          setState(fromDoc(saved.data));
        }
      } catch {
        // Offline or the server is busy: try again on the next change or launch.
      }
    },
    [remote, member],
  );

  // Once loaded and signed in: read the server's copy and settle which one wins.
  useEffect(() => {
    if (!loaded || !remote || !member) return;
    let cancelled = false;
    void remote
      .get()
      .then(async (server) => {
        if (cancelled) return;
        const plan = reconcile(latest.current as unknown as Doc, meta.current, member, server);
        if (plan.kind === "adopt") {
          quiet.current = true;
          setState(fromDoc(plan.data));
          saveMeta({ member, version: plan.version, dirty: false });
        } else if (plan.kind === "push") {
          saveMeta({ member, version: plan.baseVersion, dirty: true });
          if (plan.data !== (latest.current as unknown as Doc)) {
            quiet.current = true;
            setState(fromDoc(plan.data));
          }
          await send();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [loaded, remote, member, send]);

  // Every change: keep it on the device, and send it to the server shortly after.
  useEffect(() => {
    if (!loaded) return;
    void storage.setItem(KEY, JSON.stringify(state)).catch(() => undefined);
    if (quiet.current) {
      quiet.current = false;
      return;
    }
    // Another member's copy is still on this phone until the server's copy replaces it.
    if (!remote || !member || (meta.current.member && meta.current.member !== member)) return;
    saveMeta({ ...meta.current, member, dirty: true });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void send(), SEND_AFTER_MS);
  }, [state, loaded, remote, member, send]);

  // Leaving the app: send now rather than wait.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active") void send();
    });
    return () => sub.remove();
  }, [send]);

  // update and reset never change, so effects can depend on them safely.
  const actions = useMemo(
    () => ({
      update: (change: (state: PreviewState) => PreviewState) => setState(change),
      reset: () => setState(initialPreview()),
      forget: async () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        quiet.current = true;
        meta.current = emptyMeta;
        setState(initialPreview());
        await Promise.all([storage.removeItem(KEY), storage.removeItem(META_KEY)]).catch(
          () => undefined,
        );
      },
    }),
    [],
  );
  const value = useMemo<PreviewContext>(() => ({ state, ...actions }), [state, actions]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePreview(): PreviewContext {
  return useContext(Context);
}
