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
import { Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import { Icon, type IconName } from "@/components/icons";
import { Button } from "@/components/ui";
import { useLook } from "@/lib/look-context";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

/**
 * Feedback for finishing something. Research on apps people keep for years points the same
 * way: mark the end of a small task warmly, show progress that has a real end, and never
 * punish a missed day. So there are two sizes: a toast for small saves and a moment for
 * finishing a task, plus "today's three", a short daily list that ends.
 */

export type DailyKind = "checkin" | "question" | "story";
export const dailyKinds: { id: DailyKind; label: string; icon: IconName }[] = [
  { id: "checkin", label: "Check in", icon: "sun" },
  { id: "question", label: "Question", icon: "chat" },
  { id: "story", label: "Story", icon: "book" },
];

interface Moment {
  title: string;
  line?: string;
  icon?: IconName;
  /** Counts toward today's three. */
  daily?: DailyKind;
  next?: { label: string; onPress(): void };
  onDone?: () => void;
}

interface CelebrateContext {
  celebrate(moment: Moment): void;
  toast(text: string): void;
}

const Context = createContext<CelebrateContext>({
  celebrate: () => undefined,
  toast: () => undefined,
});

export function useCelebrate(): CelebrateContext {
  return useContext(Context);
}

/** Today's three: which of check-in, question and story are done today. */
export function useDaily(): { done: Set<DailyKind>; mark(kind: DailyKind): void } {
  const { state, update } = usePreview();
  const day = today();
  const done = useMemo(
    () => new Set<DailyKind>(state.daily?.day === day ? state.daily.done : []),
    [state.daily, day],
  );
  const mark = useCallback(
    (kind: DailyKind) =>
      update((s) => {
        const d = today();
        const had = s.daily?.day === d ? s.daily.done : [];
        if (had.includes(kind)) return s;
        const days = s.practiceDays.includes(d) ? s.practiceDays : [...s.practiceDays, d];
        return { ...s, daily: { day: d, done: [...had, kind] }, practiceDays: days };
      }),
    [update],
  );
  return { done, mark };
}

const native = Platform.OS !== "web";

export function CelebrateProvider({ children }: { children: ReactNode }) {
  const [moment, setMoment] = useState<Moment | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const daily = useDaily();

  const celebrate = useCallback(
    (m: Moment) => {
      if (m.daily) daily.mark(m.daily);
      setMoment(m);
    },
    [daily],
  );
  const toast = useCallback((text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastText(text);
    toastTimer.current = setTimeout(() => setToastText(null), 2200);
  }, []);
  const value = useMemo(() => ({ celebrate, toast }), [celebrate, toast]);

  return (
    <Context.Provider value={value}>
      {children}
      {toastText && <Toast text={toastText} />}
      {moment && (
        <MomentSheet
          moment={moment}
          done={daily.done}
          onClose={(then) => {
            setMoment(null);
            then?.();
          }}
        />
      )}
    </Context.Provider>
  );
}

function Toast({ text }: { text: string }) {
  const look = useLook();
  const y = useRef(new Animated.Value(20)).current;
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(y, { toValue: 0, useNativeDriver: native, speed: 18, bounciness: 8 }),
      Animated.timing(o, { toValue: 1, duration: 160, useNativeDriver: native }),
    ]).start();
  }, [y, o]);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 96,
        alignItems: "center",
        opacity: o,
        transform: [{ translateY: y }],
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: "#263245",
          borderRadius: 999,
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderWidth: 1,
          borderColor: `${look.accent}66`,
        }}
      >
        <Icon name="check" size={14} color={look.accent} stroke={3} />
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 14, color: colors.text }}>
          {text}
        </Text>
      </View>
    </Animated.View>
  );
}

const sparks = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1);
  const reach = 78 + (i % 3) * 22;
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, size: 6 + (i % 3) * 3, i };
});

function MomentSheet(props: {
  moment: Moment;
  done: Set<DailyKind>;
  onClose(then?: () => void): void;
}) {
  const { moment, done } = props;
  const look = useLook();
  const rise = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(rise, { toValue: 1, useNativeDriver: native, speed: 14, bounciness: 7 }),
      Animated.sequence([
        Animated.delay(120),
        Animated.spring(pop, { toValue: 1, useNativeDriver: native, speed: 12, bounciness: 14 }),
      ]),
      Animated.sequence([
        Animated.delay(160),
        Animated.timing(burst, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: native,
        }),
      ]),
    ]).start();
  }, [rise, burst, pop]);
  const palette = [look.accent, look.accent2, colors.jade, colors.text];
  const all = done.size >= dailyKinds.length;
  const left = dailyKinds.filter((k) => !done.has(k.id));
  return (
    <View
      accessibilityViewIsModal
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        justifyContent: "flex-end",
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          backgroundColor: "rgba(8,11,17,0.78)",
          opacity: rise,
        }}
      >
        <Pressable
          accessibilityLabel="Close"
          style={{ flex: 1 }}
          onPress={() => props.onClose(moment.onDone)}
        />
      </Animated.View>
      <Animated.View
        style={{
          backgroundColor: "#1B2433",
          borderTopLeftRadius: 34,
          borderTopRightRadius: 34,
          padding: space.xl,
          paddingBottom: space.xxl,
          gap: space.lg,
          alignItems: "center",
          borderTopWidth: 1,
          borderColor: `${look.accent}55`,
          opacity: rise,
          transform: [
            { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) },
          ],
        }}
      >
        <View style={{ width: 120, height: 120, alignItems: "center", justifyContent: "center" }}>
          {sparks.map((s) => (
            <Animated.View
              key={s.i}
              style={{
                position: "absolute",
                width: s.size,
                height: s.size,
                borderRadius: s.size / 2,
                backgroundColor: palette[s.i % palette.length],
                opacity: burst.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, s.x] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, s.y] }) },
                ],
              }}
            />
          ))}
          <Animated.View
            style={{
              width: 92,
              height: 92,
              borderRadius: 46,
              backgroundColor: look.accent,
              alignItems: "center",
              justifyContent: "center",
              transform: [
                { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
              ],
            }}
          >
            <Icon name={moment.icon ?? "check"} size={42} color={look.onAccent} stroke={2.6} />
          </Animated.View>
        </View>
        <View style={{ gap: 6, alignItems: "center" }}>
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: font.heading,
              fontSize: 26,
              lineHeight: 32,
              color: colors.text,
              textAlign: "center",
            }}
          >
            {all && moment.daily ? "That's today done" : moment.title}
          </Text>
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 16,
              lineHeight: 23,
              color: "#B9C2D0",
              textAlign: "center",
            }}
          >
            {all && moment.daily
              ? "Check-in, question and story. That's enough for one day. See you tomorrow."
              : moment.line}
          </Text>
        </View>
        {moment.daily && (
          <View style={{ flexDirection: "row", gap: 10 }}>
            {dailyKinds.map((k) => {
              const on = done.has(k.id);
              return (
                <View
                  key={k.id}
                  accessible
                  accessibilityLabel={`${k.label}: ${on ? "done" : "not yet"}`}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 999,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    backgroundColor: on ? `${look.accent}26` : "rgba(255,255,255,0.06)",
                  }}
                >
                  <Icon
                    name={on ? "check" : k.icon}
                    size={14}
                    color={on ? look.accent : colors.textSecondary}
                    stroke={on ? 3 : 2}
                  />
                  <Text
                    style={{
                      fontFamily: font.bodySemibold,
                      fontSize: 13,
                      color: on ? colors.text : colors.textSecondary,
                    }}
                  >
                    {k.label}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
        <View style={{ alignSelf: "stretch", gap: space.sm }}>
          {moment.next && (
            <Button label={moment.next.label} onPress={() => props.onClose(moment.next?.onPress)} />
          )}
          <Button
            label={
              moment.next
                ? "Done for now"
                : all || !moment.daily
                  ? "Done"
                  : `Done · ${left.length} left today`
            }
            variant={moment.next ? "quiet" : "primary"}
            onPress={() => props.onClose(moment.onDone)}
          />
        </View>
      </Animated.View>
    </View>
  );
}

/** Today's three on the Today screen: a short list with a real end. */
export function DailyThree(props: { also?: DailyKind[]; onPress(kind: DailyKind): void }) {
  const look = useLook();
  const { done } = useDaily();
  const isDone = (k: DailyKind) => done.has(k) || !!props.also?.includes(k);
  const count = dailyKinds.filter((k) => isDone(k.id)).length;
  return (
    <View
      style={{
        backgroundColor: "rgba(15,20,28,0.55)",
        borderRadius: 22,
        padding: 12,
        gap: 10,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.text }}>
          {count === 3 ? "That's today done. See you tomorrow." : "Today's three"}
        </Text>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: look.accent }}>
          {count} of 3
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {dailyKinds.map((k) => {
          const on = isDone(k.id);
          return (
            <Pressable
              key={k.id}
              accessibilityRole="button"
              accessibilityLabel={`${k.label}: ${on ? "done" : "to do"}`}
              onPress={() => props.onPress(k.id)}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                borderRadius: 14,
                backgroundColor: on ? look.accent : "rgba(255,255,255,0.07)",
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Icon
                name={on ? "check" : k.icon}
                size={15}
                color={on ? look.onAccent : colors.text}
                stroke={on ? 3 : 2}
              />
              <Text
                style={{
                  fontFamily: font.bodySemibold,
                  fontSize: 13,
                  color: on ? look.onAccent : colors.text,
                }}
              >
                {k.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
