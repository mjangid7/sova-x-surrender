import { useState } from "react";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { values } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Chip, Chips, PreviewScreen } from "@/preview/ui";

/** Life direction (Path): values, a North Star, and the identity-direction-decision-action chain. */
export default function Direction() {
  const { state, update } = usePreview();
  const d = state.direction;
  const [edit, setEdit] = useState(false);
  const set = (patch: Partial<typeof d>) =>
    update((s) => ({ ...s, direction: { ...s.direction, ...patch } }));
  return (
    <PreviewScreen
      title="Life direction"
      who="private"
      intro="You're not broken, you're unfinished. Work backwards from who you want to become."
    >
      <Card>
        <Heading>Your three values</Heading>
        <Chips>
          {values.map((v) => (
            <Chip
              key={v}
              label={v}
              selected={d.values.includes(v)}
              onPress={() =>
                set({
                  values: d.values.includes(v)
                    ? d.values.filter((x) => x !== v)
                    : [...d.values, v].slice(-3),
                })
              }
            />
          ))}
        </Chips>
      </Card>
      {edit ? (
        <Card>
          <Field
            label="North Star: the life you want to have built"
            value={d.northStar}
            onChangeText={(t) => set({ northStar: t })}
            multiline
          />
          <Field
            label="Identity: who I am becoming"
            value={d.identity}
            onChangeText={(t) => set({ identity: t })}
          />
          <Field
            label="Action: one thing this week"
            value={d.action}
            onChangeText={(t) => set({ action: t })}
          />
          <Button label="Done" onPress={() => setEdit(false)} />
        </Card>
      ) : (
        <>
          <Card>
            <Small>North Star</Small>
            <Body>{d.northStar}</Body>
          </Card>
          <Card>
            <Small>Identity → direction → decision → action</Small>
            <Body>I am becoming: {d.identity}</Body>
            <Body>Guided by: {d.values.join(", ")}</Body>
            <Body>This week I will: {d.action}</Body>
          </Card>
          <Button label="Edit" variant="quiet" onPress={() => setEdit(true)} />
        </>
      )}
      <Small>The coach keeps this in mind and asks about your weekly action on Sunday.</Small>
    </PreviewScreen>
  );
}
