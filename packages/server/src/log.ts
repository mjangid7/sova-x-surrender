import type { UsageRecord } from "@surrender/ai";

/**
 * Server logs. They carry ids, counts and timings, never message content
 * (docs/implementation/01-product-plan.md, Privacy).
 */
export type Logger = (
  event: string,
  fields?: Record<string, string | number | boolean | null>,
  /** The caught error, for crash reporting. Its message never goes into the log line. */
  error?: unknown,
) => void;

export const consoleLogger: Logger = (event, fields = {}) => {
  console.log(JSON.stringify({ event, at: new Date().toISOString(), ...fields }));
};

export function usageLogger(log: Logger) {
  return (record: UsageRecord) => log("ai_call", { ...record });
}

/**
 * A logger that also sends every caught error to crash reporting, tagged with the log event
 * and its fields (ids, routes and counts, never content).
 */
export function reportingLogger(
  log: Logger,
  report: (
    error: unknown,
    event: string,
    fields: Record<string, string | number | boolean | null>,
  ) => void,
): Logger {
  return (event, fields = {}, error) => {
    log(event, fields);
    if (error !== undefined) report(error, event, fields);
  };
}
