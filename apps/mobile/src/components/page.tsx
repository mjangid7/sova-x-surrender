import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { Icon, type IconName } from "@/components/icons";
import { PrivateBadge, styles } from "@/components/ui";
import { usePageArt } from "@/lib/page-art";
import { useLook } from "@/lib/look-context";
import { font, space } from "@/lib/theme";

/**
 * The top of an inner page: its picture, name, one line on what it is for, and who sees it.
 * The picture and colour come from the route unless given.
 */
export function PageHero(props: {
  title: string;
  intro?: string | undefined;
  who?: "private" | "shared" | "circle" | undefined;
  icon?: IconName;
  color?: string;
  kicker?: string;
  right?: ReactNode;
}) {
  const fromRoute = usePageArt();
  const color = props.color ?? fromRoute.color;
  const icon = props.icon ?? fromRoute.icon;
  const who =
    props.who === "private"
      ? "Only you see this"
      : props.who === "shared"
        ? "You both see this"
        : props.who === "circle"
          ? "Everyone in this circle sees this"
          : null;
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 22,
            backgroundColor: `${color}26`,
            borderWidth: 1,
            borderColor: `${color}55`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size={30} color={color} />
        </View>
        {props.right ?? (who && <PrivateBadge label={who} shared={props.who !== "private"} />)}
      </View>
      <View style={{ gap: 6 }}>
        {props.kicker && (
          <Text
            style={{
              fontFamily: font.bodySemibold,
              fontSize: 12,
              letterSpacing: 0.8,
              textTransform: "uppercase",
              color,
            }}
          >
            {props.kicker}
          </Text>
        )}
        <Text accessibilityRole="header" style={styles.title}>
          {props.title}
        </Text>
        {props.intro && (
          <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 23, color: "#B9C2D0" }}>
            {props.intro}
          </Text>
        )}
      </View>
    </View>
  );
}

/** A thin bar for "step 2 of 5": progress with a real end. */
export function Steps({
  current,
  total,
  label,
}: {
  current: number;
  total: number;
  label?: string;
}) {
  const look = useLook();
  return (
    <View
      accessible
      accessibilityLabel={label ?? `Step ${current} of ${total}`}
      style={{ flexDirection: "row", gap: 6 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 5,
            borderRadius: 3,
            backgroundColor: i < current ? look.accent : "rgba(255,255,255,0.12)",
          }}
        />
      ))}
    </View>
  );
}

/** A quiet line at the foot of screens that still show sample data. */
export function SampleNote() {
  return (
    <Text
      style={{
        fontFamily: font.body,
        fontSize: 12,
        color: "#6F7A8C",
        textAlign: "center",
        paddingTop: space.md,
      }}
    >
      Preview with sample data. It stays on this phone.
    </Text>
  );
}
