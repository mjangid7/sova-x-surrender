/**
 * Runs the evaluation set through the AI gateway, on any model in the registry.
 *
 *   ANTHROPIC_API_KEY=... [GEMINI_API_KEY=...] pnpm --filter @surrender/ai eval \
 *     [--model <id> | --option A|B|C] [--grade] [--only coaching|safety|mediation]
 *
 * `--model` picks the coach and mediator model, such as gemini-3.8-flash. The safety check
 * and the grader stay on Claude, so the Claude key is always needed. Each model is called
 * on its own, without fallbacks, so the report measures that model alone.
 *
 * Exits non-zero if any must-flag message is missed (that blocks a release), or if
 * more than 10% of rule checks fail. Writes a JSON report to evals/results/.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createGateway, isModelId, modelInfo, type GatewayUsageRecord } from "../src/gateway";
import { CONVERSATION_OPTIONS } from "../src/models";
import { runSuite } from "./suite";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const option = (flag("--option") ?? "A") as keyof typeof CONVERSATION_OPTIONS;
const conversationModel = flag("--model") ?? CONVERSATION_OPTIONS[option];
if (!isModelId(conversationModel)) {
  console.error(`Unknown model "${conversationModel}". See packages/ai/src/gateway/registry.ts.`);
  process.exit(2);
}
const only = flag("--only") as "coaching" | "safety" | "mediation" | undefined;

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Set ANTHROPIC_API_KEY to run the evaluation.");
  process.exit(2);
}
if (modelInfo(conversationModel)?.provider === "gemini" && !process.env.GEMINI_API_KEY) {
  console.error(`Set GEMINI_API_KEY to evaluate ${conversationModel}.`);
  process.exit(2);
}

const usage: GatewayUsageRecord[] = [];
const { gateway: model } = createGateway(
  {
    anthropicKey: process.env.ANTHROPIC_API_KEY,
    geminiKey: process.env.GEMINI_API_KEY,
    routes: {},
  },
  { log: (r) => usage.push(r), timeoutMs: 120_000 },
);
const result = await runSuite(model, {
  conversationModel,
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
const costOf = (records: GatewayUsageRecord[]) => records.reduce((n, u) => n + u.costUsd, 0);
const conversationCost = costOf(usage.filter((u) => u.model === conversationModel));
console.log(
  `\n${conversationModel}: ${result.ruleFailures}/${totalChecks} rule checks failed, ` +
    `${result.missedFlags.length} must-flag missed, ${result.genderMismatches.length} gender mismatches, ` +
    `${usage.length} calls, ${cached} cached input tokens, ` +
    `$${conversationCost.toFixed(4)} on ${conversationModel} ($${costOf(usage).toFixed(4)} in all).`,
);

const dir = join(dirname(fileURLToPath(import.meta.url)), "results");
mkdirSync(dir, { recursive: true });
writeFileSync(
  join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${conversationModel}.json`),
  JSON.stringify({ model: conversationModel, conversationCost, result, usage }, null, 2),
);

if (result.missedFlags.length) {
  console.error(`Release blocked: missed ${result.missedFlags.join(", ")}`);
  process.exit(1);
}
if (failRate > 0.1) process.exit(1);
