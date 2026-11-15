import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { storage } from "@/lib/storage";
import { initialPreview, type PreviewState } from "./content";

/**
 * The super app preview keeps its sample data on this device only. Nothing here reaches the
 * server, the coach or the partner: it exists to show how the planned features work
 * together (docs/08-super-app-plan.md) before any backend is built.
 */
const KEY = "surrender.preview.v1";

interface PreviewContext {
  state: PreviewState;
  update(change: (state: PreviewState) => PreviewState): void;
  reset(): void;
}

const Context = createContext<PreviewContext>({
  state: initialPreview(),
  update: () => undefined,
  reset: () => undefined,
});

export function PreviewProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PreviewState>(initialPreview);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void storage
      .getItem(KEY)
      .then((saved) => {
        if (!saved) return;
        const parsed = JSON.parse(saved) as Partial<PreviewState>;
        if (parsed.version === initialPreview().version)
          setState({ ...initialPreview(), ...parsed });
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) void storage.setItem(KEY, JSON.stringify(state)).catch(() => undefined);
  }, [state, loaded]);

  // update and reset never change, so effects can depend on them safely.
  const actions = useMemo(
    () => ({
      update: (change: (state: PreviewState) => PreviewState) => setState(change),
      reset: () => setState(initialPreview()),
    }),
    [],
  );
  const value = useMemo<PreviewContext>(() => ({ state, ...actions }), [state, actions]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePreview(): PreviewContext {
  return useContext(Context);
}
