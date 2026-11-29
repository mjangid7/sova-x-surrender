import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ageOn } from "@surrender/shared";
import {
  bandOf,
  clampAge,
  MAX_AGE,
  MIN_AGE,
  situationStage,
  type Situation,
} from "@surrender/shared/engine";
import { GenderChoices, toGender, type GenderAnswer } from "@/components/gender-choices";
import { Icon } from "@/components/icons";
import { Kicker } from "@/components/kit";
import { KidsToggle, SituationPicker } from "@/components/situation-picker";
import { useCelebrate } from "@/components/celebrate";
import { PageHero } from "@/components/page";
import { Button, Screen } from "@/components/ui";
import { looks } from "@/lib/look";
import { situationInfo } from "@/lib/situation";
import { useProfile } from "@/lib/queries";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

/**
 * The check-in: where are you right now? Single, looking, dating, engaged, married,
 * separated, divorced and more. The answer picks the questions, stories, guides, check-up,
 * coach tips and options; gender and age add their layer. Asked again every 30 days.
 */
export default function StageCheck() {
  const current = useLifeStage();
  const { update } = usePreview();
  const { toast } = useCelebrate();
  const { data: profile } = useProfile();
  const profileAge = profile?.date_of_birth ? ageOn(profile.date_of_birth, new Date()) : null;
  const [situation, setSituationState] = useState<Situation>(current.situation);
  const [kids, setKidsState] = useState(current.kids);
  const [age, setAgeState] = useState(current.age);
  const [touched, setTouched] = useState(false);
  const [gender, setGender] = useState<GenderAnswer | undefined>(
    current.gender ?? (current.chosen ? "none" : undefined),
  );
  // The profile can load after the screen opens; follow it until the member changes the age.
  useEffect(() => {
    if (touched) return;
    setAgeState(current.age);
    setSituationState(current.situation);
    setKidsState(current.kids);
    setGender(current.gender ?? (current.chosen ? "none" : undefined));
  }, [current.age, current.situation, current.kids, current.gender, current.chosen, touched]);
  const setSituation = (s: Situation) => {
    setTouched(true);
    setSituationState(s);
  };
  const setKids = (k: boolean) => {
    setTouched(true);
    setKidsState(k);
  };
  const stage = situationStage[situation];
  const info = situationInfo[situation];
  const setAge = (a: number) => {
    setTouched(true);
    setAgeState(a);
  };
  const look = looks[bandOf(age)];
  const locked = !!current.lockedUntil;

  function save() {
    update((s) => ({
      ...s,
      gender: gender === undefined ? s.gender : toGender(gender),
      lifeStage: {
        // While locked, where they are stays as it was and the 30 days keep running.
        stage: locked ? current.stage : stage,
        situation: locked ? current.situation : situation,
        kids,
        age: profileAge !== null && clampAge(profileAge) === age ? null : age,
        askedAt: locked && current.askedAt ? current.askedAt : today(),
      },
    }));
    toast("Saved. Your feed is updated.");
    if (router.canGoBack()) router.back();
    else router.replace("/coach");
  }

  return (
    <Screen>
      <PageHero
        kicker={locked ? "Profile" : "Monthly check-in"}
        title={locked ? "Your profile" : "Where are you right now?"}
        intro={
          locked
            ? "Your lessons, stories, questions and coach tips follow this."
            : "Your lessons, stories, questions and coach tips follow this. You can change it once a month, so pick what's true for the weeks ahead."
        }
        who="private"
        icon={info.icon}
        color={look.accent}
      />

      {locked ? (
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: space.lg,
            gap: space.sm,
          }}
        >
          <Kicker color={look.accent}>Where you are</Kicker>
          <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
            {situationInfo[current.situation].label}
          </Text>
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 14,
              lineHeight: 20,
              color: colors.textSecondary,
            }}
          >
            {`You can update this from ${new Date(`${current.lockedUntil}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}. Real change takes a few weeks, so we keep your path steady and ask again then.`}
          </Text>
        </View>
      ) : (
        <SituationPicker value={situation} onChange={setSituation} />
      )}

      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 22,
          padding: space.lg,
          gap: space.sm,
        }}
      >
        <Kicker color={look.accent2}>Children</Kicker>
        <KidsToggle value={kids} onChange={setKids} />
      </View>

      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 22,
          padding: space.lg,
          gap: space.sm,
        }}
      >
        <Kicker color={look.accent2}>Your age</Kicker>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
          <Step
            label="Younger"
            icon="back"
            disabled={age <= MIN_AGE}
            onPress={() => setAge(age - 1)}
          />
          <Text
            accessibilityLiveRegion="polite"
            style={{
              fontFamily: font.heading,
              fontSize: 40,
              color: colors.text,
              minWidth: 64,
              textAlign: "center",
            }}
          >
            {age}
          </Text>
          <Step
            label="Older"
            icon="chevron"
            disabled={age >= MAX_AGE}
            onPress={() => setAge(age + 1)}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: font.headingBold, fontSize: 16, color: look.accent }}>
              {look.name}
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
              {look.ages} · {info.line}
            </Text>
          </View>
        </View>
        <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
          {profileAge !== null
            ? `From your date of birth you're ${profileAge}. Change it here to see the app at another age.`
            : "We use this to pick what fits your age."}
        </Text>
      </View>

      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 22,
          padding: space.lg,
          gap: space.sm,
        }}
      >
        <Kicker color={look.accent2}>You are</Kicker>
        <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
          Everyone keeps the lessons for everyone. This adds ones written for men or for women.
        </Text>
        <GenderChoices
          value={gender}
          onChange={(g) => {
            setTouched(true);
            setGender(g);
          }}
        />
      </View>

      <Button label="Show me my feed" onPress={save} />
    </Screen>
  );
}

function Step(props: {
  label: string;
  icon: "back" | "chevron";
  disabled: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: colors.line,
        alignItems: "center",
        justifyContent: "center",
        opacity: props.disabled ? 0.4 : 1,
      }}
    >
      <Icon name={props.icon} size={16} color={colors.text} />
    </Pressable>
  );
}
