import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Kicker } from "@/components/kit";
import { PageHero } from "@/components/page";
import { Button, Screen } from "@/components/ui";
import { answerCache, SIMILAR_AT, type CacheEntry, type CacheStats } from "@/learn/ai-cache";
import { useLook } from "@/lib/look-context";
import { storage } from "@/lib/storage";
import { colors, font, space } from "@/lib/theme";

const kindName: Record<CacheEntry["kind"], string> = {
  checkin: "Check-in reply",
  checkup: "Check-up read",
  profile: "Love profile read",
  untangle: "Untangle read",
};

/**
 * How AI answers are reused: the answer dataset and cache, with hit counts. A demo and
 * team view; no member data or free text is stored here, only answer patterns.
 */
export default function AiCacheScreen() {
  const look = useLook();
  const [entries, setEntries] = useState<CacheEntry[]>([]);
  const [stats, setStats] = useState<CacheStats | null>(null);
  const refresh = useCallback(() => {
    const cache = answerCache(storage);
    void cache.list().then((list) => {
      setEntries(list);
      setStats({ ...cache.stats });
    });
  }, []);
  useEffect(refresh, [refresh]);

  const used = entries.filter((e) => e.hits > 0);
  const saved = stats ? stats.exact + stats.similar : 0;

  return (
    <Screen>
      <PageHero
        kicker="How answers are reused"
        title="AI answer cache"
        intro={`When two people give the same answers, the second gets the stored AI answer instantly. Close matches (${Math.round(SIMILAR_AT * 100)}% of answers the same, same context) reuse it too. Only answer patterns are stored, never what anyone wrote.`}
        icon="sparkle"
        color={look.accent}
      />

      {stats && (
        <View style={{ flexDirection: "row", gap: space.sm }}>
          {[
            { label: "Stored", value: stats.entries },
            { label: "Served", value: stats.served },
            { label: "From cache", value: saved },
            { label: "Newly written", value: stats.generated },
          ].map((s) => (
            <View
              key={s.label}
              style={{
                flex: 1,
                backgroundColor: colors.surface,
                borderRadius: 16,
                padding: space.md,
                gap: 2,
              }}
            >
              <Text style={{ fontFamily: font.heading, fontSize: 22, color: colors.text }}>
                {s.value}
              </Text>
              <Text style={{ fontFamily: font.body, fontSize: 11, color: colors.textSecondary }}>
                {s.label}
              </Text>
            </View>
          ))}
        </View>
      )}

      <Kicker color={look.accent2}>{used.length ? "Used so far" : "Nothing used yet"}</Kicker>
      {used.length === 0 && (
        <Text style={{ fontFamily: font.body, fontSize: 14, color: colors.textSecondary }}>
          Check in, take a check-up or finish the love profile, then come back to see which answers
          came from the cache.
        </Text>
      )}
      {used.slice(0, 20).map((e) => (
        <EntryRow key={e.key} entry={e} />
      ))}

      <Kicker
        color={look.accent2}
      >{`Dataset written ahead: ${entries.filter((e) => e.origin === "dataset").length} answers`}</Kicker>
      <Text
        style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: colors.textSecondary }}
      >
        Every check-up with all answers fine, every check-up with one area needing care, and every
        mood with each check-in tag. On the server, the model writes these in a batch and a
        counsellor reviews them before they're served.
      </Text>

      <Button
        label="Clear the cache"
        variant="quiet"
        onPress={() => void answerCache(storage).clear().then(refresh)}
      />
    </Screen>
  );
}

function EntryRow({ entry }: { entry: CacheEntry }) {
  const look = useLook();
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 18, padding: space.md, gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: look.accent }}>
          {kindName[entry.kind]}
        </Text>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.textSecondary }}>
          {`${entry.origin === "dataset" ? "Dataset" : "Written here"} · used ${entry.hits}×`}
        </Text>
      </View>
      <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
        {[...Object.entries(entry.context).map(([k, v]) => `${k}: ${v}`), ...entry.answers].join(
          " · ",
        )}
      </Text>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.text }}>
        {entry.text}
      </Text>
    </View>
  );
}
