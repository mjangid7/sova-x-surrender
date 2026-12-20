import { Switch, Text, View } from "react-native";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { dayOffset, daysBetween, today } from "@/lib/dates";
import { cyclePhase, cyclePhases, symptoms } from "@/member/content";
import { useMember } from "@/member/store";
import { Callout, Chip, Chips, ToolScreen } from "@/components/tool-screen";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { isConsentGranted } from "@sova/shared";
import { useApi } from "@/lib/api";
import { keys, useConsent } from "@/lib/queries";

/**
 * Cycle care (Tides), for the member who tracks. Dates and symptoms stay private; the member
 * chooses whether a partner sees the phase name and care cues, and nothing else.
 */
export default function Cycle() {
  const { state, update } = useMember();
  const api = useApi();
  const consent = useConsent();
  const queryClient = useQueryClient();
  const [consentError, setConsentError] = useState(false);
  const c = state.cycle;
  // Care cues are a ledger consent (issue #6), not local state: the switch
  // reflects the server record and stays off until it loads.
  const cuesOn = consent.data
    ? isConsentGranted(consent.data.current, "cycle_empathy_cues")
    : false;
  async function setCues(value: boolean) {
    if (!api) return;
    setConsentError(false);
    try {
      await api.setConsent("cycle_empathy_cues", value, { source: "cycle" });
      await queryClient.invalidateQueries({ queryKey: keys.consent });
      setCycle({ share: { ...c.share, cues: value } });
    } catch {
      setConsentError(true);
    }
  }
  const setCycle = (patch: Partial<typeof c>) =>
    update((s) => ({ ...s, cycle: { ...s.cycle, ...patch } }));
  if (!c.on) {
    return (
      <ToolScreen
        title="Cycle care"
        who="private"
        intro="Optional. Turn it on only if it helps you."
      >
        <Body>
          Track your cycle privately and get each day in plain words. If you want, your partner sees
          only the phase and a suggestion for how to support you, never your dates or symptoms.
        </Body>
        <Button label="Turn on cycle care" onPress={() => setCycle({ on: true })} />
      </ToolScreen>
    );
  }
  const day = (daysBetween(c.start, today()) % c.length) + 1;
  const phase = cyclePhase(day);
  const logged = c.symptoms[today()] ?? [];
  const month = Array.from({ length: 28 }, (_, i) => dayOffset(i - day + 1));
  return (
    <ToolScreen title="Cycle care" who="private">
      <Card>
        <Small>Day {day} · estimated</Small>
        <Heading>{phase.name} phase</Heading>
        <Body>{phase.plain}</Body>
      </Card>
      <Card>
        <Heading>This cycle</Heading>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
          {month.map((d, i) => {
            const p = cyclePhase(i + 1);
            return (
              <View
                key={d}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: p.color,
                  opacity: d === today() ? 1 : 0.45,
                }}
              >
                <Text
                  style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.surface }}
                >
                  {i + 1}
                </Text>
              </View>
            );
          })}
        </View>
        <Small>{cyclePhases.map((p) => p.name).join(" · ")}</Small>
      </Card>
      <Card>
        <Heading>How are you today?</Heading>
        <Chips>
          {symptoms.map((s) => (
            <Chip
              key={s}
              label={s}
              selected={logged.includes(s)}
              onPress={() =>
                setCycle({
                  symptoms: {
                    ...c.symptoms,
                    [today()]: logged.includes(s) ? logged.filter((x) => x !== s) : [...logged, s],
                  },
                })
              }
            />
          ))}
        </Chips>
      </Card>
      <Card>
        <Heading>What Your partner sees</Heading>
        {(
          [
            ["phase", "Phase name"],
            ["cues", "Care suggestions for them"],
            ["symptoms", "Symptoms you log"],
          ] as const
        ).map(([key, label]) => (
          <View
            key={key}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: space.md,
            }}
          >
            <Body>{label}</Body>
            <Switch
              accessibilityLabel={label}
              value={key === "cues" ? cuesOn : c.share[key]}
              disabled={key === "cues" && !consent.data}
              onValueChange={(v) =>
                key === "cues" ? void setCues(v) : setCycle({ share: { ...c.share, [key]: v } })
              }
              trackColor={{ true: colors.aligned, false: colors.ground }}
            />
          </View>
        ))}
        <Small>Your dates are never shared. You can stop sharing at any time.</Small>
        {consentError && (
          <Small>That didn't save, so nothing changed. Check your connection and try again.</Small>
        )}
      </Card>
      {cuesOn && (
        <Callout title={`$Your partner sees today`}>
          <Body>{phase.cue}</Body>
        </Callout>
      )}
      <Button
        label="Turn off and delete cycle data"
        variant="quiet"
        onPress={() => setCycle({ on: false, symptoms: {} })}
      />
    </ToolScreen>
  );
}
