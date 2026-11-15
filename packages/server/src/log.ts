import type { UsageRecord } from "@surrender/ai";

/**
 * Server logs. They carry ids, counts and timings, never message content
 * (docs/implementation/01-product-plan.md, Privacy).
 */
export type Logger = (
  event: string,
  fields?: Record<string, string | number | boolean | null>,
) => void;

export const consoleLogger: Logger = (event, fields = {}) => {
  console.log(JSON.stringify({ event, at: new Date().toISOString(), ...fields }));
};

export function usageLogger(log: Logger) {
  return (record: UsageRecord) => log("ai_call", { ...record });
}
