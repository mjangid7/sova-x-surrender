import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Icon } from "@/components/icons";
import { Kicker, Ring } from "@/components/kit";
import { Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { dayOffset, daysBetween, today } from "@/lib/dates";
import { PARTNER } from "@/preview/content";
import {
  WEEKLY_MINUTES,
  cadenceStatus,
  cadences,
  dueText,
  formatMinutes,
  humanDays,
  type Cadence,
} from "@/preview/rules";
import { cadenceColor, cadenceIcon, useRhythm } from "@/preview/rules-ui";
import { Callout, Chip, Chips, PreviewScreen } from "@/preview/ui";

const durations = [30, 60, 90, 120];

/** The 2-2-2-2 rhythm: quality time, dates, getaways and holidays, with what's due next. */
export default function Rhythm() {
  const { log, add } = useRhythm();
  const [kind, setKind] = useState<Cadence>("hours");
  const [minutes, setMinutes] = useState(60);
  const [note, setNote] = useState("");
  const [when, setWhen] = useState<"today" | "yesterday">("today");

  const history = [...log].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 8);

  function save() {
    add({
      kind,
      day: when === "today" ? today() : dayOffset(-1),
      ...(kind === "hours" ? { minutes } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    });
    setNote("");
  }

  return (
    <PreviewScreen
      title="Our 2-2-2-2 rhythm"
      who="shared"
      intro={`2 hours together each week, a date every 2 weeks, a weekend away every 2 months and a holiday every 2 years, with ${PARTNER}.`}
    >
      <Callout title="Honest note" color={colors.toDiscuss}>
        <Small>
          This exact formula isn't scientifically proven. What research does support is regular
          communication, shared new experiences and emotional support. Use the numbers as a gentle
          rhythm, not a score.
        </Small>
      </Callout>

      {cadences.map((c) => {
        const s = cadenceStatus(c.id, log);
        const late = c.id !== "hours" && s.daysLeft < 0;
        const tint = late ? colors.danger : cadenceColor[c.id];
        return (
          <View
            key={c.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: space.lg,
              backgroundColor: colors.surface,
              borderRadius: 22,
              padding: space.md,
            }}
          >
            <Ring value={s.progress} size={68} width={7} color={tint}>
              {c.id === "hours" ? (
                <Text style={{ fontFamily: font.heading, fontSize: 14, color: colors.text }}>
                  {formatMinutes(s.minutesThisWeek)}
                </Text>
              ) : (
                <Icon name={cadenceIcon[c.id]} size={22} color={tint} />
              )}
            </Ring>
            <View style={{ flex: 1, gap: 2 }}>
              <Kicker color={tint}>{c.every}</Kicker>
              <Text style={{ fontFamily: font.headingBold, fontSize: 17, color: colors.text }}>
                {c.label}
              </Text>
              <Text
                style={{
                  fontFamily: font.bodySemibold,
                  fontSize: 13,
                  color: late ? colors.danger : colors.text,
                }}
              >
                {dueText(s)}
              </Text>
              <Small>
                {c.id === "hours"
                  ? `${formatMinutes(s.minutesThisWeek)} of ${formatMinutes(WEEKLY_MINUTES)} this week`
                  : s.last
                    ? daysBetween(s.last, today()) === 0
                      ? "Last: today"
                      : `Last: ${humanDays(daysBetween(s.last, today()))} ago`
                    : c.idea}
              </Small>
            </View>
          </View>
        );
      })}

      <Card>
        <Heading>Log time together</Heading>
        <Chips>
          {cadences.map((c) => (
            <Chip
              key={c.id}
              label={c.label}
              selected={kind === c.id}
              onPress={() => setKind(c.id)}
            />
          ))}
        </Chips>
        {kind === "hours" && (
          <Chips>
            {durations.map((d) => (
              <Chip
                key={d}
                label={formatMinutes(d)}
                selected={minutes === d}
                onPress={() => setMinutes(d)}
              />
            ))}
          </Chips>
        )}
        <Chips>
          <Chip label="Today" selected={when === "today"} onPress={() => setWhen("today")} />
          <Chip
            label="Yesterday"
            selected={when === "yesterday"}
            onPress={() => setWhen("yesterday")}
          />
        </Chips>
        <Field
          label="What did you do? (optional)"
          value={note}
          onChangeText={setNote}
          placeholder={cadences.find((c) => c.id === kind)?.idea}
          maxLength={80}
        />
        <Button label="Log it" onPress={save} />
      </Card>

      <Card>
        <Heading>Recently</Heading>
        {history.map((h) => {
          const spec = cadences.find((c) => c.id === h.kind);
          return (
            <View
              key={h.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: space.md,
                paddingVertical: 4,
              }}
            >
              <Icon name={cadenceIcon[h.kind]} size={18} color={cadenceColor[h.kind]} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
                  {h.note ?? spec?.label}
                  {h.minutes ? ` · ${formatMinutes(h.minutes)}` : ""}
                </Text>
                <Small>
                  {spec?.label} ·{" "}
                  {new Date(`${h.day}T00:00:00`).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    ...(h.day.slice(0, 4) === today().slice(0, 4) ? {} : { year: "numeric" }),
                  })}
                </Small>
              </View>
            </View>
          );
        })}
      </Card>

      <Button
        label="Why these habits help"
        variant="quiet"
        onPress={() =>
          router.push({ pathname: "/grow/rule/[id]", params: { id: "two-two-two-two" } })
        }
      />
      <Button
        label="Open the playbook"
        variant="quiet"
        onPress={() => router.push("/grow/rules")}
      />
    </PreviewScreen>
  );
}
