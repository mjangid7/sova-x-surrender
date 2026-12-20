import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Button, Choice, ErrorText, Field, Heading, Screen } from "@/components/ui";
import { useMatchApi, type MatchProfile } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useMatchStatus } from "@/lib/queries";
import { space } from "@/lib/theme";
import { withMatchGate } from "@/components/match-gate";

/** City, who they are looking for, an age range and a few words. No photos. */
function MatchProfileScreen() {
  const { m } = useI18n();
  const t = m.match.profile;
  const api = useMatchApi();
  const queryClient = useQueryClient();
  const saved = useMatchStatus().data?.profile ?? null;
  return saved === undefined ? null : (
    <Form
      key={saved ? "saved" : "new"}
      initial={saved}
      t={t}
      onSave={async (profile) => {
        if (!api) return false;
        const result = await api.saveProfile(profile);
        await queryClient.invalidateQueries({ queryKey: ["match"] });
        return result.ok;
      }}
      errorText={m.match.tryAgain}
    />
  );
}

function Form(props: {
  initial: MatchProfile | null;
  t: ReturnType<typeof useI18n>["m"]["match"]["profile"];
  onSave(profile: Omit<MatchProfile, "about"> & { about?: string }): Promise<boolean>;
  errorText: string;
}) {
  const { t, initial } = props;
  const [city, setCity] = useState(initial?.city.replace(/\b\w/g, (c) => c.toUpperCase()) ?? "");
  const [gender, setGender] = useState<"woman" | "man" | null>(initial?.gender ?? null);
  const [seeking, setSeeking] = useState<"woman" | "man" | null>(initial?.seeking ?? null);
  const [minAge, setMinAge] = useState(String(initial?.minAge ?? 24));
  const [maxAge, setMaxAge] = useState(String(initial?.maxAge ?? 40));
  const [about, setAbout] = useState(initial?.about ?? "");
  const [open, setOpen] = useState(initial?.open ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const min = Number(minAge);
  const max = Number(maxAge);
  const valid =
    city.trim().length >= 2 &&
    gender &&
    seeking &&
    Number.isInteger(min) &&
    Number.isInteger(max) &&
    min >= 24 &&
    max <= 60 &&
    min <= max;

  async function save() {
    if (!valid) return;
    setBusy(true);
    setError(false);
    const ok = await props.onSave({
      city: city.trim(),
      gender,
      seeking,
      minAge: min,
      maxAge: max,
      open,
      ...(about.trim() ? { about: about.trim() } : {}),
    });
    setBusy(false);
    if (ok) router.back();
    else setError(true);
  }

  return (
    <Screen>
      <PageHero title={t.title} />
      <Field label={t.city} value={city} onChangeText={setCity} autoCapitalize="words" />
      <Heading>{t.gender}</Heading>
      <View style={{ gap: space.sm }}>
        {(["woman", "man"] as const).map((g) => (
          <Choice key={g} label={t[g]} selected={gender === g} onPress={() => setGender(g)} />
        ))}
      </View>
      <Heading>{t.seeking}</Heading>
      <View style={{ gap: space.sm }}>
        {(["woman", "man"] as const).map((g) => (
          <Choice key={g} label={t[g]} selected={seeking === g} onPress={() => setSeeking(g)} />
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Field
            label={t.minAge}
            value={minAge}
            onChangeText={setMinAge}
            keyboardType="number-pad"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label={t.maxAge}
            value={maxAge}
            onChangeText={setMaxAge}
            keyboardType="number-pad"
          />
        </View>
      </View>
      <Field label={t.about} value={about} onChangeText={setAbout} multiline maxLength={500} />
      <Choice kind="checkbox" label={t.open} selected={open} onPress={() => setOpen(!open)} />
      {error && <ErrorText>{props.errorText}</ErrorText>}
      <Button label={t.save} onPress={() => void save()} disabled={!valid} busy={busy} />
    </Screen>
  );
}

export default withMatchGate(MatchProfileScreen);
