// Crash reporting for the server functions. Off unless SENTRY_DSN is set. A report carries
// the error's type and stack, the log event and its fields (ids, routes, counts), never the
// error's message, which can quote stored data, and never a request body.
import * as Sentry from "@sentry/deno";

export function startCrashReporting(dsn: string | undefined, environment: string) {
  if (!dsn) return null;
  Sentry.init({
    dsn,
    environment,
    // Functions are short-lived and serve many members: no global integrations that keep
    // request data or patch the runtime.
    defaultIntegrations: false,
    tracesSampleRate: 0,
    beforeSend(event) {
      for (const value of event.exception?.values ?? []) value.value = value.type ?? "Error";
      delete event.request;
      delete event.extra;
      delete event.message;
      return event;
    },
  });
  return (
    error: unknown,
    event: string,
    fields: Record<string, string | number | boolean | null>,
  ) => {
    Sentry.withScope((scope) => {
      scope.setTag("event", event);
      for (const [key, value] of Object.entries(fields))
        if (key !== "error") scope.setTag(key, String(value));
      Sentry.captureException(error instanceof Error ? error : new Error(event));
    });
    // Send before the function instance is frozen.
    const sent = Sentry.flush(2000);
    (
      globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }
    ).EdgeRuntime?.waitUntil(sent);
  };
}
