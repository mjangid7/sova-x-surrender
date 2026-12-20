import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from "react-native-svg";
import { Icon, type IconName } from "@/components/icons";
import { colors, font, radius, space } from "@/lib/theme";
import { useLook } from "@/lib/look-context";
import { appendSpoken, useVoice, voiceLanguages, type VoiceLanguage } from "@/lib/voice";

/** Browsers draw their own focus box on text fields; ours is the coloured border. */
export const noOutline = (Platform.OS === "web" ? { outlineStyle: "none" } : {}) as object;

/**
 * The building blocks of the redesign: one picture and one action per card, a microphone
 * on every answer, and small visuals (rings, dials, radar) instead of paragraphs.
 */

export function Kicker({
  children,
  color = colors.primary,
}: {
  children: ReactNode;
  color?: string;
}) {
  return (
    <Text
      style={{
        fontFamily: font.bodySemibold,
        fontSize: 12,
        letterSpacing: 0.8,
        color,
        textTransform: "uppercase",
      }}
    >
      {children}
    </Text>
  );
}

/** Large reading text for questions and stories. */
export function Serif({ children, size = 22 }: { children: ReactNode; size?: number }) {
  return (
    <Text
      style={{
        fontFamily: font.serif,
        fontSize: size,
        lineHeight: size * 1.36,
        color: colors.text,
      }}
    >
      {children}
    </Text>
  );
}

export function Pill(props: { label: string; color?: string; filled?: boolean }) {
  const c = props.color ?? colors.textSecondary;
  return (
    <Text
      style={{
        alignSelf: "flex-start",
        fontFamily: font.bodySemibold,
        fontSize: 12,
        color: props.filled ? colors.ground : c,
        backgroundColor: props.filled ? c : `${c}29`,
        borderRadius: radius.pill,
        paddingHorizontal: 10,
        paddingVertical: 4,
        overflow: "hidden",
      }}
    >
      {props.label}
    </Text>
  );
}

/** A round tappable icon. */
export function IconButton(props: {
  icon: IconName;
  label: string;
  onPress(): void;
  size?: number;
  color?: string;
  background?: string;
}) {
  const size = props.size ?? 44;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: props.background ?? "transparent",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={props.icon} size={Math.round(size * 0.45)} color={props.color ?? colors.text} />
    </Pressable>
  );
}

/** A card that opens something: optional picture on the left, title, one line, arrow. */
export function RowCard(props: {
  title: string;
  detail?: string;
  kicker?: string;
  kickerColor?: string;
  icon?: IconName;
  iconColor?: string;
  left?: ReactNode;
  onPress(): void;
}) {
  const tint = props.iconColor ?? colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[props.kicker, props.title, props.detail].filter(Boolean).join(". ")}
      onPress={props.onPress}
      style={({ pressed }) => ({
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: space.md,
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {props.left ??
        (props.icon && (
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              backgroundColor: `${tint}26`,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name={props.icon} color={tint} />
          </View>
        ))}
      <View style={{ flex: 1, gap: 2 }}>
        {props.kicker && <Kicker color={props.kickerColor ?? tint}>{props.kicker}</Kicker>}
        <Text style={{ fontFamily: font.headingBold, fontSize: 17, color: colors.text }}>
          {props.title}
        </Text>
        {props.detail && (
          <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
            {props.detail}
          </Text>
        )}
      </View>
      <Icon name="chevron" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

/** A progress ring with something in the middle. */
export function Ring(props: {
  value: number;
  size?: number;
  width?: number;
  color?: string;
  children?: ReactNode;
  label?: string;
}) {
  const size = props.size ?? 56;
  const w = props.width ?? 6;
  const r = (size - w) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, props.value));
  return (
    <View
      accessible={!!props.label}
      accessibilityLabel={props.label}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.line}
          strokeWidth={w}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={props.color ?? colors.jade}
          strokeWidth={w}
          fill="none"
          strokeDasharray={`${c * v} ${c}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {props.children}
    </View>
  );
}

export type Temperature = "calm" | "simmering" | "flooded";
export const temperatureColor: Record<Temperature, string> = {
  calm: colors.jade,
  simmering: colors.gold,
  flooded: colors.danger,
};

/** The "how hot is it" dial: green, gold and red arcs with a needle. */
export function Dial({ value, label }: { value: Temperature; label: string }) {
  const angle = value === "calm" ? -60 : value === "simmering" ? 0 : 60;
  const needle = useRef(new Animated.Value(angle)).current;
  const [shown, setShown] = useState(angle);
  useEffect(() => {
    const id = needle.addListener(({ value: v }) => setShown(v));
    Animated.timing(needle, { toValue: angle, duration: 400, useNativeDriver: false }).start();
    return () => needle.removeListener(id);
  }, [angle, needle]);
  return (
    <View accessible accessibilityLabel={label} style={{ alignItems: "center" }}>
      <Svg width={240} height={128} viewBox="0 0 240 128">
        <Path
          d="M20 120 A100 100 0 0 1 76 30"
          stroke={colors.jade}
          strokeWidth={16}
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M86 25 A100 100 0 0 1 154 25"
          stroke={colors.gold}
          strokeWidth={16}
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M164 30 A100 100 0 0 1 220 120"
          stroke={colors.danger}
          strokeWidth={16}
          fill="none"
          strokeLinecap="round"
        />
        <G transform={`rotate(${shown} 120 120)`}>
          <Line
            x1={120}
            y1={120}
            x2={120}
            y2={42}
            stroke={colors.text}
            strokeWidth={4}
            strokeLinecap="round"
          />
        </G>
        <Circle cx={120} cy={120} r={8} fill={colors.text} />
      </Svg>
    </View>
  );
}

/** Two people across a few areas, as overlapping shapes. Values are 0 to 1. */
export function Radar(props: {
  axes: string[];
  series: { values: number[]; color: string; visible?: boolean }[];
  label: string;
  size?: number;
}) {
  const size = props.size ?? 300;
  const h = size * 0.78;
  const R = size * 0.27;
  const cx = size / 2;
  const cy = h / 2 + 6;
  const n = props.axes.length;
  const pt = (i: number, r: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  };
  const poly = (vals: number[]) =>
    vals
      .map((v, i) =>
        pt(i, v * R)
          .map((x) => x.toFixed(1))
          .join(","),
      )
      .join(" ");
  return (
    <View
      accessible
      accessibilityLabel={props.label}
      style={{ width: size, height: h, alignSelf: "center" }}
    >
      <Svg width={size} height={h}>
        {[1, 0.66, 0.33].map((s) => (
          <Polygon key={s} points={poly(Array(n).fill(s))} fill="none" stroke={colors.line} />
        ))}
        {props.series.map((s, i) =>
          s.visible === false ? null : (
            <Polygon
              key={i}
              points={poly(s.values)}
              fill={s.color}
              fillOpacity={0.22}
              stroke={s.color}
              strokeWidth={2}
            />
          ),
        )}
      </Svg>
      {props.axes.map((a, i) => {
        const [x, y] = pt(i, R + 16);
        const right = x > cx + 4;
        const left = x < cx - 4;
        return (
          <Text
            key={a}
            style={{
              position: "absolute",
              top: y - 9,
              ...(right
                ? { left: x }
                : left
                  ? { right: size - x }
                  : { left: x - 50, width: 100, textAlign: "center" }),
              fontFamily: font.bodySemibold,
              fontSize: 12,
              color: colors.textSecondary,
            }}
          >
            {a}
          </Text>
        );
      })}
    </View>
  );
}

/** A soft glowing circle, for a person's mood or the coach. */
export function Orb(props: { size: number; color: string; children?: ReactNode; label?: string }) {
  return (
    <View
      accessible={!!props.label}
      accessibilityLabel={props.label}
      style={{
        width: props.size,
        height: props.size,
        borderRadius: props.size / 2,
        backgroundColor: props.color,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: Math.max(4, props.size / 12),
        borderColor: `${props.color}40`,
      }}
    >
      {props.children}
    </View>
  );
}

export function Initial({
  name,
  color,
  size = 40,
}: {
  name: string;
  color: string;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontFamily: font.heading, fontSize: size * 0.4, color: colors.ground }}>
        {name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

/** A segmented switch, for Learn / Talk / Practise and similar. */
export function Segmented<T extends string>(props: {
  options: { id: T; label: string }[];
  value: T;
  onChange(v: T): void;
  color?: string;
  onColor?: string;
}) {
  const look = useLook();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        backgroundColor: colors.surface,
        borderRadius: 14,
        padding: 4,
        gap: 4,
      }}
    >
      {props.options.map((o) => {
        const on = o.id === props.value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => props.onChange(o.id)}
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: on ? (props.color ?? look.accent) : "transparent",
            }}
          >
            <Text
              style={{
                fontFamily: font.bodySemibold,
                fontSize: 14,
                color: on ? (props.onColor ?? look.onAccent) : colors.textSecondary,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A big answer card with an icon, for questionnaires. */
export function OptionCard(props: {
  label: string;
  detail?: string;
  icon?: IconName;
  color?: string;
  selected: boolean;
  onPress(): void;
  tall?: boolean;
  /** One option per row: icon on the left, words on the right. */
  wide?: boolean;
}) {
  const look = useLook();
  const c = props.color ?? look.accent;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: props.selected }}
      accessibilityLabel={props.detail ? `${props.label}. ${props.detail}` : props.label}
      onPress={props.onPress}
      style={({ pressed }) => ({
        flex: props.wide ? undefined : 1,
        minHeight: props.wide ? undefined : props.tall ? 190 : 150,
        borderRadius: 22,
        padding: space.lg,
        gap: 6,
        borderWidth: 2,
        borderColor: props.selected ? c : colors.surfaceRaised,
        backgroundColor: props.selected ? "#1E2836" : colors.surface,
        opacity: pressed ? 0.85 : 1,
        ...(props.tall ? { alignItems: "center", justifyContent: "center" } : {}),
        ...(props.wide ? { flexDirection: "row", alignItems: "center", gap: space.md } : {}),
      })}
    >
      {props.icon && (
        <View
          style={{
            width: props.tall ? 64 : 48,
            height: props.tall ? 64 : 48,
            borderRadius: 16,
            backgroundColor: props.selected ? `${c}33` : colors.surfaceRaised,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: props.wide ? 0 : 4,
          }}
        >
          <Icon name={props.icon} size={props.tall ? 34 : 26} color={c} />
        </View>
      )}
      <View
        style={{
          gap: 6,
          flex: props.wide ? 1 : undefined,
          alignSelf: props.tall ? "center" : undefined,
        }}
      >
        <Text
          style={{
            fontFamily: font.headingBold,
            fontSize: 16,
            lineHeight: 21,
            color: colors.text,
            textAlign: props.tall ? "center" : "left",
          }}
        >
          {props.label}
        </Text>
        {props.detail && (
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 13,
              color: colors.textSecondary,
              textAlign: props.tall ? "center" : "left",
            }}
          >
            {props.detail}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/** Two options at a time, laid out two per row. */
export function OptionGrid({ children }: { children: ReactNode[] }) {
  const rows: ReactNode[][] = [];
  children.forEach((c, i) => {
    if (i % 2 === 0) rows.push([c]);
    else rows[rows.length - 1]?.push(c);
  });
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          {r}
          {r.length === 1 && <View style={{ flex: 1 }} />}
        </View>
      ))}
    </View>
  );
}

/** The big gold microphone. Pulses while listening. */
export function MicButton(props: {
  listening: boolean;
  onPress(): void;
  size?: number;
  label?: string;
}) {
  const look = useLook();
  const size = props.size ?? 72;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!props.listening) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 700,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [props.listening, pulse]);
  const ring = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] });
  return (
    <View
      style={{
        width: size * 1.5,
        height: size * 1.5,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: look.accent,
          opacity: props.listening ? 0.22 : 0.12,
          transform: [{ scale: props.listening ? ring : 1.2 }],
        }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          props.label ?? (props.listening ? "Stop listening" : "Speak your answer")
        }
        accessibilityState={{ busy: props.listening }}
        onPress={props.onPress}
        style={({ pressed }) => ({
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: props.listening ? look.accent : look.accent,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Icon
          name={props.listening ? "stop" : "mic"}
          size={size * 0.42}
          color={look.onAccent}
          stroke={2.2}
        />
      </Pressable>
    </View>
  );
}

/** Moving bars while the microphone is on. */
export function Waveform({ active, bars = 28 }: { active: boolean; bars?: number }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((t) => t + 1), 140);
    return () => clearInterval(id);
  }, [active]);
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: "row", alignItems: "center", gap: 3, height: 44 }}
    >
      {Array.from({ length: bars }, (_, i) => (
        <View
          key={i}
          style={{
            width: 4,
            borderRadius: 2,
            height: active ? 8 + ((i * 47 + tick * 13 + (i % 5) * 11) % 34) : 4,
            backgroundColor: active ? colors.primary : colors.line,
          }}
        />
      ))}
    </View>
  );
}

const voiceErrors: Record<string, string> = {
  keyboard: "Tap the box and use your keyboard's microphone to speak.",
  blocked: "Your browser blocked the microphone. Allow it in the address bar, or type instead.",
  failed: "Couldn't hear that. Try again, or type instead.",
};

/** Language chips for speaking. */
export function VoiceLanguages(props: { value: string; onChange(key: string): void }) {
  const look = useLook();
  return (
    <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
      {voiceLanguages.map((l) => {
        const on = props.value === l.key;
        return (
          <Pressable
            key={l.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => props.onChange(l.key)}
            style={{
              borderRadius: radius.pill,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderWidth: 1,
              borderColor: on ? look.accent : colors.line,
              backgroundColor: on ? look.accent : "transparent",
            }}
          >
            <Text
              style={{
                fontFamily: font.bodySemibold,
                fontSize: 13,
                color: on ? look.onAccent : colors.text,
              }}
            >
              {l.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function languageOf(key: string): VoiceLanguage {
  return voiceLanguages.find((l) => l.key === key)?.lang ?? "en-IN";
}

/**
 * A text answer with a microphone beside it. Speaking adds to what is typed, so people can
 * mix both. Used by every free-text answer in the app.
 */
export function VoiceField(
  props: TextInputProps & {
    label: string;
    value: string;
    onChangeText(text: string): void;
    hideLabel?: boolean;
  },
) {
  const look = useLook();
  const { label, value, onChangeText, hideLabel, style, ...input } = props;
  const [lang, setLang] = useState("en");
  const latest = useRef(value);
  latest.current = value;
  const voice = useVoice((said) => onChangeText(appendSpoken(latest.current, said)));
  const showing = voice.listening ? appendSpoken(value, voice.interim) : value;
  return (
    <View style={{ gap: space.xs }}>
      {!hideLabel && (
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
          {label}
        </Text>
      )}
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: space.sm,
          borderRadius: 18,
          borderWidth: 1.5,
          borderColor: voice.listening ? look.accent : colors.line,
          backgroundColor: colors.surface,
          padding: 6,
          paddingLeft: space.lg,
        }}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          value={showing}
          onChangeText={onChangeText}
          editable={!voice.listening}
          style={[
            {
              flex: 1,
              minHeight: 44,
              fontFamily: font.body,
              fontSize: 17,
              color: colors.text,
              paddingVertical: 10,
              ...noOutline,
            },
            style,
          ]}
          {...input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            voice.listening ? "Stop listening" : `Speak instead of typing: ${label}`
          }
          onPress={() => (voice.listening ? voice.stop() : voice.start(languageOf(lang)))}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: voice.listening ? look.accent : colors.surfaceRaised,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon
            name={voice.listening ? "stop" : "mic"}
            size={20}
            color={voice.listening ? look.onAccent : look.accent}
          />
        </Pressable>
      </View>
      {voice.listening && (
        <View style={{ gap: space.sm }}>
          <VoiceLanguages
            value={lang}
            onChange={(k) => {
              setLang(k);
              voice.stop();
              setTimeout(() => voice.start(languageOf(k)), 250);
            }}
          />
        </View>
      )}
      {voice.error && (
        <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
          {voiceErrors[voice.error]}
        </Text>
      )}
    </View>
  );
}

/** A story illustration: a room at night, two people, and the object the story turns on. */
export type Prop =
  "phone" | "food" | "suitcase" | "money" | "laptop" | "tea" | "baby" | "car" | "flowers" | "tv";

export function Scene(props: {
  width: number;
  height: number;
  left: string;
  right: string;
  prop?: Prop;
  night?: boolean;
  mood?: "close" | "apart";
  third?: string;
}) {
  const { width: w, height: h } = props;
  const apart = props.mood === "apart";
  const lx = w * (apart ? 0.2 : 0.3);
  const rx = w * (apart ? 0.8 : 0.7);
  const floor = h * 0.74;
  const head = h * 0.13;
  const sky = props.night === false ? "#5B4A78" : colors.dusk;
  return (
    <Svg width={w} height={h} accessibilityElementsHidden>
      <Rect x={0} y={0} width={w} height={h} fill={sky} />
      <Rect
        x={w * 0.62}
        y={h * 0.1}
        width={w * 0.26}
        height={h * 0.26}
        rx={8}
        fill={colors.duskDeep}
      />
      <Circle
        cx={w * 0.75}
        cy={h * 0.23}
        r={h * 0.06}
        fill={props.night === false ? "#F6C77A" : "#F3E3C2"}
      />
      <Rect x={0} y={floor} width={w} height={h - floor} fill="#221A33" />
      <Rect
        x={w * 0.1}
        y={floor - h * 0.05}
        width={w * 0.8}
        height={h * 0.05}
        rx={6}
        fill="#7A5C8E"
      />
      {/* People: a head and shoulders each. */}
      <Circle cx={lx} cy={floor - h * 0.25} r={head} fill={props.left} />
      <Rect
        x={lx - head * 1.1}
        y={floor - h * 0.15}
        width={head * 2.2}
        height={h * 0.1}
        rx={head}
        fill={props.left}
      />
      <Circle cx={rx} cy={floor - h * 0.24} r={head} fill={props.right} />
      <Rect
        x={rx - head * 1.1}
        y={floor - h * 0.14}
        width={head * 2.2}
        height={h * 0.09}
        rx={head}
        fill={props.right}
      />
      {props.third && (
        <>
          <Circle cx={w * 0.5} cy={floor - h * 0.33} r={head * 0.8} fill={props.third} />
          <Rect
            x={w * 0.5 - head * 0.9}
            y={floor - h * 0.24}
            width={head * 1.8}
            height={h * 0.19}
            rx={head * 0.8}
            fill={props.third}
          />
        </>
      )}
      <PropShape kind={props.prop} x={rx} w={w} h={h} floor={floor} />
    </Svg>
  );
}

function PropShape({
  kind,
  x,
  w,
  h,
  floor,
}: {
  kind?: Prop;
  x: number;
  w: number;
  h: number;
  floor: number;
}) {
  const mid = w * 0.5;
  switch (kind) {
    case "phone":
      return (
        <>
          <Circle cx={x - 6} cy={floor - h * 0.14} r={h * 0.1} fill="#9FD3F0" opacity={0.15} />
          <Rect x={x - 14} y={floor - h * 0.2} width={16} height={h * 0.12} rx={3} fill="#9FD3F0" />
        </>
      );
    case "food":
      return <Ellipse cx={mid} cy={floor - h * 0.06} rx={w * 0.09} ry={h * 0.025} fill="#B5543C" />;
    case "tea":
      return (
        <>
          <Rect
            x={mid - 22}
            y={floor - h * 0.12}
            width={16}
            height={h * 0.07}
            rx={3}
            fill="#E9DCC8"
          />
          <Rect
            x={mid + 6}
            y={floor - h * 0.12}
            width={16}
            height={h * 0.07}
            rx={3}
            fill="#E9DCC8"
          />
        </>
      );
    case "money":
      return (
        <>
          <Rect
            x={mid - 26}
            y={floor - h * 0.1}
            width={52}
            height={h * 0.05}
            rx={4}
            fill="#7CC6A6"
          />
          <Circle cx={mid} cy={floor - h * 0.075} r={h * 0.015} fill="#1C3A31" />
        </>
      );
    case "suitcase":
      return (
        <>
          <Rect
            x={mid - 20}
            y={floor - h * 0.04}
            width={40}
            height={h * 0.16}
            rx={5}
            fill="#E9C85A"
          />
          <Rect
            x={mid - 8}
            y={floor - h * 0.07}
            width={16}
            height={h * 0.04}
            rx={3}
            fill="none"
            stroke="#E9C85A"
            strokeWidth={3}
          />
        </>
      );
    case "laptop":
      return (
        <>
          <Rect x={x - 28} y={floor - h * 0.16} width={40} height={h * 0.1} rx={3} fill="#C9CFDA" />
          <Rect x={x - 32} y={floor - h * 0.065} width={48} height={4} rx={2} fill="#C9CFDA" />
        </>
      );
    case "baby":
      return (
        <>
          <Ellipse cx={mid} cy={floor - h * 0.04} rx={w * 0.08} ry={h * 0.045} fill="#9FB4F0" />
          <Circle cx={mid - w * 0.05} cy={floor - h * 0.06} r={h * 0.035} fill="#F3D2C4" />
        </>
      );
    case "flowers":
      return (
        <>
          <Rect x={mid - 3} y={floor - h * 0.14} width={6} height={h * 0.09} fill="#7CC6A6" />
          <Circle cx={mid} cy={floor - h * 0.16} r={h * 0.035} fill="#E8998D" />
          <Circle cx={mid - 12} cy={floor - h * 0.13} r={h * 0.028} fill="#F3E3C2" />
          <Circle cx={mid + 12} cy={floor - h * 0.13} r={h * 0.028} fill="#E9C85A" />
        </>
      );
    case "tv":
      return (
        <Rect
          x={mid - 40}
          y={h * 0.14}
          width={80}
          height={h * 0.18}
          rx={6}
          fill="#9FD3F0"
          opacity={0.5}
        />
      );
    case "car":
      return (
        <>
          <Rect
            x={mid - 40}
            y={floor - h * 0.1}
            width={80}
            height={h * 0.08}
            rx={10}
            fill="#9FB4F0"
          />
          <Circle cx={mid - 22} cy={floor - h * 0.015} r={h * 0.025} fill="#141A24" />
          <Circle cx={mid + 22} cy={floor - h * 0.015} r={h * 0.025} fill="#141A24" />
        </>
      );
    default:
      return null;
  }
}

const moodColors = ["#6F7FA8", "#8B9CC4", "#C9B98F", "#9CCFB6", "#7CC6A6"];

/** Five faces from very low to great, for the daily check-in. The chosen one grows. */
export function MoodDots(props: {
  value: number | null;
  onChange(v: number): void;
  labels: Record<string, string>;
  size?: number;
}) {
  const size = props.size ?? 46;
  return (
    <View
      accessibilityRole="radiogroup"
      style={{ flexDirection: "row", justifyContent: "space-between", gap: 4 }}
    >
      {[1, 2, 3, 4, 5].map((v) => {
        const on = props.value === v;
        return (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={props.labels[String(v)]}
            onPress={() => props.onChange(v)}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: "center",
              gap: 8,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                height: size * 1.3,
                justifyContent: "center",
                transform: [{ scale: on ? 1.22 : 1 }],
              }}
            >
              <Face mood={v} size={size} dim={props.value !== null && !on} ring={on} />
            </View>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: on ? font.bodySemibold : font.body,
                fontSize: 12,
                color: on ? colors.text : colors.textSecondary,
              }}
            >
              {props.labels[String(v)]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small drawn face: the mouth goes from a frown at 1 to a wide smile at 5. */
export function Face(props: { mood: number; size: number; dim?: boolean; ring?: boolean }) {
  const { mood, size } = props;
  const fill = moodColors[mood - 1] ?? moodColors[2];
  const bend = [-5, -2.5, 0, 3.5, 6.5][mood - 1] ?? 0;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" opacity={props.dim ? 0.38 : 1}>
      {props.ring && (
        <Circle cx={24} cy={24} r={23} fill="none" stroke={colors.text} strokeWidth={2} />
      )}
      <Circle cx={24} cy={24} r={20} fill={fill} />
      <Circle cx={17} cy={20} r={2.4} fill="#1B2230" />
      <Circle cx={31} cy={20} r={2.4} fill="#1B2230" />
      <Path
        d={`M15 ${30 - bend / 2} Q24 ${30 + bend} 33 ${30 - bend / 2}`}
        stroke="#1B2230"
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/** The sky behind the greeting: dawn, day or dusk, from the hour. */
export function Sky(props: {
  part: "morning" | "afternoon" | "evening";
  height: number;
  width: number;
  /** Colours for the age band; the time of day still sets the sun. */
  stops?: readonly [string, string, string];
}) {
  const stops =
    props.stops ??
    (props.part === "morning"
      ? ["#3B4A75", "#B9876F", colors.ground]
      : props.part === "afternoon"
        ? ["#2F5D7C", "#6E8FA8", colors.ground]
        : ["#2B2347", "#4A3358", colors.ground]);
  return (
    <Svg
      width={props.width}
      height={props.height}
      style={{ position: "absolute", left: 0, top: 0 }}
      accessibilityElementsHidden
    >
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={stops[0]} />
          <Stop offset="0.58" stopColor={stops[1]} />
          <Stop offset="1" stopColor={stops[2]} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={props.width} height={props.height} fill="url(#sky)" />
      <Circle
        cx={props.width - 48}
        cy={64}
        r={22}
        fill={props.part === "evening" ? "#F3E3C2" : "#F6C77A"}
        opacity={0.95}
      />
      <Circle
        cx={props.width - 48}
        cy={64}
        r={40}
        fill={props.part === "evening" ? "#F3E3C2" : "#F6C77A"}
        opacity={0.12}
      />
    </Svg>
  );
}

/** A grid of recent practice days, newest on the right. */
export function DayGrid({
  days,
  today,
  weeks = 26,
  rows = 4,
}: {
  days: Iterable<string>;
  /** Today as YYYY-MM-DD. */
  today: string;
  weeks?: number;
  rows?: number;
}) {
  const set = new Set(days);
  const total = weeks * rows;
  const start = Date.parse(`${today}T00:00:00Z`);
  const cells: boolean[] = [];
  for (let i = total - 1; i >= 0; i--)
    cells.push(set.has(new Date(start - i * 86_400_000).toISOString().slice(0, 10)));
  const count = cells.filter(Boolean).length;
  return (
    <View
      accessible
      accessibilityLabel={`${count} practice days in the last ${total} days`}
      style={{ flexDirection: "row", gap: 3 }}
    >
      {Array.from({ length: weeks }, (_, w) => (
        <View key={w} style={{ flex: 1, gap: 3 }}>
          {Array.from({ length: rows }, (_, r) => {
            const on = cells[w * rows + r];
            return (
              <View
                key={r}
                style={{
                  aspectRatio: 1,
                  borderRadius: 2,
                  backgroundColor: on ? colors.jade : "#1F2836",
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

/**
 * The voice-first answer: a big microphone, a moving waveform and what was heard so far.
 * The words stay editable once the microphone is off. `autoStart` opens the microphone
 * straight away, for when someone tapped a mic to get here.
 */
export function VoiceAnswer(props: {
  value: string;
  onChange(text: string): void;
  autoStart?: boolean;
  placeholder?: string;
}) {
  const [lang, setLang] = useState("en");
  const latest = useRef(props.value);
  latest.current = props.value;
  const voice = useVoice((said) => props.onChange(appendSpoken(latest.current, said)));
  const started = useRef(false);
  useEffect(() => {
    if (!props.autoStart || started.current) return;
    started.current = true;
    voice.start(languageOf("en"));
  }, [props.autoStart, voice]);
  const showing = voice.listening ? appendSpoken(props.value, voice.interim) : props.value;
  return (
    <View style={{ alignItems: "center", gap: space.md }}>
      <TextInput
        accessibilityLabel="Your answer"
        multiline
        value={showing}
        onChangeText={props.onChange}
        editable={!voice.listening}
        placeholder={props.placeholder ?? "Tap the mic and talk. Hindi, English or both."}
        placeholderTextColor={colors.textSecondary}
        style={{
          alignSelf: "stretch",
          minHeight: 96,
          fontFamily: font.serif,
          fontSize: 20,
          lineHeight: 28,
          color: colors.text,
          textAlign: "center",
          textAlignVertical: "center",
          ...noOutline,
        }}
      />
      <Waveform active={voice.listening} />
      <MicButton
        listening={voice.listening}
        onPress={() => (voice.listening ? voice.stop() : voice.start(languageOf(lang)))}
      />
      <VoiceLanguages
        value={lang}
        onChange={(k) => {
          setLang(k);
          if (voice.listening) {
            voice.stop();
            setTimeout(() => voice.start(languageOf(k)), 250);
          }
        }}
      />
      {voice.error && (
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 13,
            color: colors.textSecondary,
            textAlign: "center",
          }}
        >
          {voiceErrors[voice.error]}
        </Text>
      )}
    </View>
  );
}
