/**
 * Validates the content engine's data files and prints coverage by age and stage.
 *   node --experimental-strip-types packages/shared/scripts/check-engine.ts [file.json ...]
 * With no files it checks every file in src/engine/data.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { pack, stages, MIN_AGE, MAX_AGE } from "../src/engine/schema.ts";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../src/engine/data");
const all = readdirSync(dataDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => join(dataDir, f));
const only = process.argv.slice(2);
let failed = false;
const packs = all.map((file) => {
  const parsed = pack.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) {
    if (!only.length || only.some((o) => file.endsWith(o))) {
      failed = true;
      console.error(`\n${file}:`);
      for (const issue of parsed.error.issues.slice(0, 40))
        console.error(`  ${issue.path.join(".")}: ${issue.message}`);
    }
    return null;
  }
  return { file, data: parsed.data };
});

const ok = packs.filter((p) => p !== null);
const sources = new Map<string, string>();
for (const { data } of ok)
  for (const s of data.sources) {
    const seen = sources.get(s.id);
    if (seen && seen.toLowerCase() !== s.title.toLowerCase()) {
      failed = true;
      console.error(`Source id ${s.id} used for two works: "${seen}" and "${s.title}"`);
    }
    sources.set(s.id, s.title);
  }
const ids = new Map<string, string>();
for (const { file, data } of ok) {
  if (only.length && !only.some((o) => file.endsWith(o))) continue;
  for (const kind of ["questions", "stories", "guides"] as const)
    for (const item of data[kind] as { id: string; sourceIds: string[] }[]) {
      const key = `${kind}:${item.id}`;
      if (ids.has(key)) {
        failed = true;
        console.error(`Duplicate ${kind} id ${item.id} in ${file} and ${ids.get(key)}`);
      }
      ids.set(key, file);
      for (const s of item.sourceIds)
        if (!sources.has(s)) {
          failed = true;
          console.error(`${file}: ${kind} ${item.id} cites unknown source ${s}`);
        }
    }
  for (const y of data.years)
    for (const s of [...y.sourceIds, ...y.facts.flatMap((f) => f.sourceIds)])
      if (!sources.has(s)) {
        failed = true;
        console.error(`${file}: year ${y.age} cites unknown source ${s}`);
      }
}

// Coverage: how many items reach each age and stage.
const scope = ok.filter(({ file }) => !only.length || only.some((o) => file.endsWith(o)));
const totals = { questions: 0, stories: 0, guides: 0, sources: sources.size, years: 0 };
for (const { data } of scope) {
  totals.questions += data.questions.length;
  totals.stories += data.stories.length;
  totals.guides += data.guides.length;
  totals.years += data.years.length;
}
console.log("Totals:", totals);
console.log("age  " + stages.map((s) => s.padEnd(14)).join(""));
for (let a = MIN_AGE; a <= MAX_AGE; a++) {
  const row = stages.map((st) => {
    const n = (kind: "questions" | "stories" | "guides") =>
      scope.reduce(
        (sum, { data }) =>
          sum +
          data[kind].filter(
            (i: { ages: [number, number]; stages: string[] }) =>
              i.ages[0] <= a && a <= i.ages[1] && i.stages.includes(st),
          ).length,
        0,
      );
    return `${n("questions")}q ${n("stories")}s ${n("guides")}g`.padEnd(14);
  });
  console.log(String(a).padEnd(5) + row.join(""));
}
if (failed) process.exit(1);
console.log("OK");
