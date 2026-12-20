import { useState } from "react";
import { Text, View } from "react-native";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, radius, space } from "@/lib/theme";
import { daysBetween, today } from "@/lib/dates";
import { EXPECTANCY, visitNotes, visitsLabel, visitsLeft } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Chip, Chips, PreviewScreen } from "@/preview/ui";

/** Visits left (Visits Left): finite time with the people you love, a one-tap log and memories. */
export default function Visits() {
  const { state, update } = usePreview();
  const [logging, setLogging] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [perYear, setPerYear] = useState("4");

  function log(personId: string) {
    update((s) => ({
      ...s,
      visits: [{ personId, day: today(), note: note || "Just because" }, ...s.visits],
    }));
    setLogging(null);
    setNote("");
  }

  const first = state.people[0];
  return (
    <PreviewScreen
      title="Visits left"
      who="private"
      intro={`A rough estimate from how often you meet and an average life of about ${EXPECTANCY} years. Not a prediction, a reminder.`}
    >
      {first && (
        <View
          style={{
            backgroundColor: colors.primary,
            borderRadius: radius.lg,
            padding: space.xl,
            gap: 4,
            width: 170,
          }}
        >
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.surface }}>
            Home screen widget
          </Text>
          <Text style={{ fontFamily: font.heading, fontSize: 34, color: colors.surface }}>
            {visitsLeft(first)}
          </Text>
          <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.surface }}>
            visits left with {first.name}
          </Text>
        </View>
      )}
      {state.people.map((p) => {
        const visits = state.visits
          .filter((v) => v.personId === p.id)
          .sort((a, b) => (a.day < b.day ? 1 : -1));
        const last = visits[0];
        return (
          <Card key={p.id}>
            <Heading>{visitsLabel(p)}</Heading>
            <Small>
              {p.city} · about {p.perYear} visits a year
              {last ? ` · last seen ${daysBetween(last.day, today())} days ago` : ""}
            </Small>
            {logging === p.id ? (
              <>
                <Chips>
                  {visitNotes.map((n) => (
                    <Chip key={n} label={n} selected={note === n} onPress={() => setNote(n)} />
                  ))}
                </Chips>
                <Button label="Save visit" onPress={() => log(p.id)} />
              </>
            ) : (
              <Button
                label={`I just saw ${p.name}`}
                variant="quiet"
                onPress={() => setLogging(p.id)}
              />
            )}
            {visits.slice(0, 3).map((v, i) => (
              <Small key={i}>
                {new Date(`${v.day}T00:00:00`).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}{" "}
                · {v.note}
              </Small>
            ))}
          </Card>
        );
      })}
      {adding ? (
        <Card>
          <Field label="Name" value={name} onChangeText={setName} />
          <Field label="Their age" value={age} onChangeText={setAge} keyboardType="number-pad" />
          <Field
            label="Visits a year"
            value={perYear}
            onChangeText={setPerYear}
            keyboardType="number-pad"
          />
          <Button
            label="Add"
            disabled={!name.trim() || !Number(age)}
            onPress={() => {
              update((s) => ({
                ...s,
                people: [
                  ...s.people,
                  {
                    id: `p${Date.now()}`,
                    name: name.trim(),
                    age: Number(age),
                    perYear: Number(perYear) || 1,
                    city: "",
                  },
                ],
              }));
              setAdding(false);
              setName("");
              setAge("");
            }}
          />
        </Card>
      ) : (
        <Button label="Add someone" variant="quiet" onPress={() => setAdding(true)} />
      )}
      <Body muted>
        Seeing them more often is the only way to change the number. Try one extra visit this month.
      </Body>
    </PreviewScreen>
  );
}
