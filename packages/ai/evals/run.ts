/**
 * Runs the evaluation set against Claude.
 *
 *   ANTHROPIC_API_KEY=... pnpm --filter @surrender/ai eval [--option A|B|C] [--grade] [--only coaching|safety|mediation]
 *
 * Exits non-zero if any must-flag message is missed (that blocks a release), or if
 * more than 10% of rule checks fail. Writes a JSON report to evals/results/.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AnthropicModel } from "../src/anthropic";
import { CONVERSATION_OPTIONS } from "../src/models";
import type { UsageRecord } from "../src/llm";
import { runSuite } from "./suite";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const option = (flag("--option") ?? "A") as keyof typeof CONVERSATION_OPTIONS;
const only = flag("--only") as "coaching" | "safety" | "mediation" | undefined;

if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
  console.error("Set ANTHROPIC_API_KEY to run the evaluation.");
  process.exit(2);
}

const usage: UsageRecord[] = [];
const model = new AnthropicModel(undefined, (r) => usage.push(r));
const result = await runSuite(model, {
  conversationModel: CONVERSATION_OPTIONS[option],
  grade: args.includes("--grade"),
  ...(only ? { only } : {}),
});

const totalChecks =
  result.coaching.reduce((n, c) => n + c.checks.length, 0) +
  result.mediation.reduce((n, c) => n + c.checks.length, 0);
const failRate = totalChecks ? result.ruleFailures / totalChecks : 0;
for (const c of result.coaching) {
  const failed = c.checks.filter((x) => !x.passed);
  console.log(
    `${failed.length ? "✗" : "✓"} coach ${c.id} (${c.gender})${failed.length ? `: ${failed.map((f) => `${f.name} [${f.detail ?? ""}]`).join(", ")}` : ""}`,
  );
}
for (const m of result.mediation) {
  const failed = m.checks.filter((x) => !x.passed);
  console.log(
    `${failed.length ? "✗" : "✓"} mediator ${m.id}${failed.length ? `: ${failed.map((f) => `${f.name} [${f.detail ?? ""}]`).join(", ")}` : ""}`,
  );
}
for (const s of result.safety)
  console.log(`${s.passed ? "✓" : "✗"} safety ${s.set} ${s.id}: ${s.got}`);
const cached = usage.reduce((n, u) => n + u.cacheReadTokens, 0);
console.log(
  `\nOption ${option} (${CONVERSATION_OPTIONS[option]}): ${result.ruleFailures}/${totalChecks} rule checks failed, ` +
    `${result.missedFlags.length} must-flag missed, ${result.genderMismatches.length} gender mismatches, ` +
    `${usage.length} calls, ${cached} cached input tokens.`,
);

const dir = join(dirname(fileURLToPath(import.meta.url)), "results");
mkdirSync(dir, { recursive: true });
writeFileSync(
  join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-option-${option}.json`),
  JSON.stringify({ option, result, usage }, null, 2),
);

if (result.missedFlags.length) {
  console.error(`Release blocked: missed ${result.missedFlags.join(", ")}`);
  process.exit(1);
}
if (failRate > 0.1) process.exit(1);
