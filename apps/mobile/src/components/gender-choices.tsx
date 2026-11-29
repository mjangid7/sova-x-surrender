import { View } from "react-native";
import { Choice } from "@/components/ui";
import { genders, type Gender } from "@/learn/growth";
import { genderInfo } from "@/learn/personal";

/** "none" means the member prefers not to say; undefined means not answered yet. */
export type GenderAnswer = Gender | "none";

export const genderDetail: Record<GenderAnswer, string> = {
  man: "Adds lessons on what men often weren't taught",
  woman: "Adds lessons on what women often carry",
  none: "You'll get the lessons for everyone",
};

/** Man, woman, or prefer not to say. Everyone keeps the shared lessons either way. */
export function GenderChoices(props: {
  value: GenderAnswer | undefined;
  onChange(value: GenderAnswer): void;
}) {
  return (
    <View style={{ gap: 10 }}>
      {[...genders, "none" as const].map((g) => (
        <Choice
          key={g}
          label={g === "none" ? "Prefer not to say" : genderInfo[g].label}
          detail={genderDetail[g]}
          selected={props.value === g}
          onPress={() => props.onChange(g)}
        />
      ))}
    </View>
  );
}

export const toGender = (answer: GenderAnswer | undefined): Gender | null =>
  answer === "man" || answer === "woman" ? answer : null;
