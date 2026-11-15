import { router } from "expo-router";
import { useState } from "react";
import { Body, Button, Card, Choice, Field, Heading, Small } from "@/components/ui";
import { PARTNER, circleKinds, questions, type Circle } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { LinkRow, PreviewScreen } from "@/preview/ui";

/**
 * Circles (Closer): separate private spaces for a couple, a parent and child, family or
 * friends. Each circle sees only its own questions. The mediator stays couple-only.
 */
export default function Circles() {
  const { state, update } = usePreview();
  const [kind, setKind] = useState<Circle["kind"]>("family");
  const [name, setName] = useState("");
  const [members, setMembers] = useState("");
  return (
    <PreviewScreen
      title="Circles"
      intro="Each circle is its own private space. Nobody sees a circle they're not in."
    >
      <Card>
        <LinkRow
          icon="♡"
          title={`You and ${PARTNER}`}
          detail="Couple · topics, agreements, mediator"
          href="/us"
        />
        {state.circles.map((c) => {
          const waiting = c.members.filter((m) => !c.answers[m]).length;
          return (
            <LinkRow
              key={c.id}
              icon="⌂"
              title={c.name}
              detail={`${c.members.length + 1} people · ${waiting ? `waiting for ${waiting}` : "all answered"}`}
              href={`/us/circle/${c.id}`}
            />
          );
        })}
      </Card>
      <Card>
        <Heading>New circle</Heading>
        {circleKinds.map((k) => (
          <Choice
            key={k.id}
            label={k.name}
            detail={k.detail}
            selected={kind === k.id}
            onPress={() => setKind(k.id)}
          />
        ))}
        <Field label="Name" value={name} onChangeText={setName} placeholder="Verma family" />
        <Field
          label="Who's in it (comma separated)"
          value={members}
          onChangeText={setMembers}
          placeholder="Mummy, Papa, Riya"
        />
        <Button
          label="Create and invite"
          disabled={!name.trim() || !members.trim()}
          onPress={() => {
            const list = members
              .split(",")
              .map((m) => m.trim())
              .filter(Boolean);
            const id = `c${Date.now()}`;
            update((s) => ({
              ...s,
              circles: [
                ...s.circles,
                {
                  id,
                  name: name.trim(),
                  kind,
                  members: list,
                  question: questions[1] ?? "",
                  answers: Object.fromEntries(list.map((m) => [m, null])),
                },
              ],
            }));
            router.replace(`/us/circle/${id}`);
          }}
        />
        <Small>
          Each person gets an invitation link by WhatsApp. Parents can join with just a phone
          number.
        </Small>
      </Card>
      <Body muted>
        Family circles share daily questions. Mediated topics stay between the two of you.
      </Body>
    </PreviewScreen>
  );
}
