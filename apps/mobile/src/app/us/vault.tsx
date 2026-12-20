import { useState } from "react";
import { Body, Button, Card, Field, Heading } from "@/components/ui";
import { PARTNER } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Chip, Chips, PreviewScreen } from "@/preview/ui";

const categories = ["Food", "Sizes", "Flowers", "Things she said", "About you"];

/** Little things (Tides' keepsake vault): favourite foods, sizes and wishes, kept together. */
export default function Vault() {
  const { state, update } = usePreview();
  const [category, setCategory] = useState("Food");
  const [text, setText] = useState("");
  return (
    <PreviewScreen
      title="Little things"
      who="shared"
      intro={`What you'd want to remember about each other. ${PARTNER} adds to it too.`}
    >
      {categories.map((c) => {
        const items = state.vault.filter((v) => v.category === c);
        if (!items.length) return null;
        return (
          <Card key={c}>
            <Heading>{c}</Heading>
            {items.map((v) => (
              <Body key={v.id}>
                • {v.text}
                {v.by === "partner" ? ` (added by ${PARTNER})` : ""}
              </Body>
            ))}
          </Card>
        );
      })}
      <Card>
        <Heading>Add something</Heading>
        <Chips>
          {categories.map((c) => (
            <Chip key={c} label={c} selected={c === category} onPress={() => setCategory(c)} />
          ))}
        </Chips>
        <Field label="What to remember" value={text} onChangeText={setText} />
        <Button
          label="Add"
          disabled={!text.trim()}
          onPress={() => {
            update((s) => ({
              ...s,
              vault: [...s.vault, { id: `v${Date.now()}`, category, text: text.trim(), by: "me" }],
            }));
            setText("");
          }}
        />
      </Card>
    </PreviewScreen>
  );
}
