import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, View } from "react-native";
import { Button, Title } from "@/components/ui";
import { canLock, unlock } from "./device";
import { useI18n } from "./i18n";
import { storage } from "./storage";
import { colors } from "./theme";
import { Icon } from "@/components/icons";

const KEY = "surrender.app-lock";

interface LockState {
  available: boolean;
  enabled: boolean;
  setEnabled(enabled: boolean): Promise<void>;
}

const LockContext = createContext<LockState>({
  available: false,
  enabled: false,
  setEnabled: async () => undefined,
});

/**
 * Optional app lock (05-security-and-privacy.md, "A partner picks up an unlocked phone").
 * When on, the app asks for fingerprint, face or PIN on opening and on returning to it.
 */
export function LockProvider({ children }: { children: ReactNode }) {
  const { m } = useI18n();
  const [available, setAvailable] = useState(false);
  const [enabled, setEnabledState] = useState(false);
  const [locked, setLocked] = useState(false);
  const enabledRef = useRef(false);

  useEffect(() => {
    void canLock().then(setAvailable);
    void storage.getItem(KEY).then((value) => {
      const on = value === "on";
      enabledRef.current = on;
      setEnabledState(on);
      setLocked(on);
    });
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background" && enabledRef.current) setLocked(true);
    });
    return () => subscription.remove();
  }, []);

  const tryUnlock = useCallback(async () => {
    if (await unlock(m.me.settings.unlock)) setLocked(false);
  }, [m]);

  useEffect(() => {
    if (locked) void tryUnlock();
  }, [locked, tryUnlock]);

  const value = useMemo<LockState>(
    () => ({
      available,
      enabled,
      async setEnabled(next) {
        if (next && !(await unlock(m.me.settings.appLockOn))) return;
        enabledRef.current = next;
        setEnabledState(next);
        await storage.setItem(KEY, next ? "on" : "off");
      },
    }),
    [available, enabled, m],
  );

  return (
    <LockContext.Provider value={value}>
      {locked ? (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            padding: 24,
            backgroundColor: colors.ground,
          }}
        >
          <Title>{m.me.settings.locked}</Title>
          <Icon name="lock" size={40} color={colors.primary} />
          <Button label={m.me.settings.unlock} onPress={() => void tryUnlock()} />
        </View>
      ) : (
        children
      )}
    </LockContext.Provider>
  );
}

export function useLock(): LockState {
  return useContext(LockContext);
}
