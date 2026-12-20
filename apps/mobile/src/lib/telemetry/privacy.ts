/**
 * What crash reports and analytics may carry. Members write about their relationships, so
 * nothing they typed, and nothing that identifies them beyond a random member id, ever
 * leaves the phone through Sentry or PostHog. These checks are plain functions so they can
 * be tested without the SDKs.
 */

/** Every product event the app may send. Adding one is a reviewed code change. */
export const EVENTS = [
  "app_opened",
  "login_code_requested",
  "login_completed",
  "onboarding_completed",
  "checkin_saved",
  "coach_message_sent",
  "coach_limit_reached",
  "lesson_completed",
  "story_opened",
  "partner_invited",
  "partner_joined",
  "topic_started",
  "agreement_saved",
  "paywall_shown",
  "purchase_completed",
  "screen_viewed",
] as const;

export type TelemetryEvent = (typeof EVENTS)[number];

export type EventProps = Record<string, string | number | boolean>;

/** A short machine word such as a screen name, plan or lesson id: never free text. */
const TOKEN = /^[a-z0-9][a-z0-9_./:-]{0,47}$/i;

/**
 * The properties that may go with an event: numbers, booleans and short tokens only. Free
 * text (anything with a space, or long) is dropped, so a member's words can't slip in.
 */
export function safeProps(props: EventProps | undefined): EventProps {
  const out: EventProps = {};
  for (const [key, value] of Object.entries(props ?? {})) {
    if (!TOKEN.test(key)) continue;
    if (typeof value === "boolean") out[key] = value;
    else if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
    else if (typeof value === "string" && TOKEN.test(value)) out[key] = value;
  }
  return out;
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const PHONE = /\+?\d[\d\s-]{8,}\d/g;

/** A URL with its query and fragment removed, and ids and phone numbers masked. */
export function safeUrl(url: string): string {
  const bare = url.split(/[?#]/)[0] ?? "";
  return bare.replace(UUID, ":id").replace(PHONE, ":phone");
}

/** Breadcrumb categories that can hold what the member typed or what is on screen. */
const DROPPED_BREADCRUMBS = new Set(["console", "touch", "ui.input", "ui.click", "xhr.body"]);

interface Breadcrumb {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
}

/** Keeps navigation and request breadcrumbs, without their content; drops the rest. */
export function safeBreadcrumb<T extends Breadcrumb>(crumb: T): T | null {
  if (crumb.category && DROPPED_BREADCRUMBS.has(crumb.category)) return null;
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(crumb.data ?? {})) {
    if (key === "url" || key === "from" || key === "to")
      data[key] = typeof value === "string" ? safeUrl(value) : undefined;
    else if (key === "method" || key === "status_code") data[key] = value;
  }
  const { message: _message, ...rest } = crumb;
  return { ...rest, data } as T;
}

interface ErrorEvent {
  message?: string;
  user?: { id?: string | number };
  request?: unknown;
  extra?: unknown;
  breadcrumbs?: Breadcrumb[];
  exception?: { values?: { type?: string; value?: string }[] };
}

/**
 * The crash report as it may leave the phone: the error's type and stack, the member's
 * random id, and safe breadcrumbs. Error messages are dropped, because they can quote data.
 */
export function safeEvent<T extends ErrorEvent>(event: T): T {
  const values = event.exception?.values?.map((v) => ({ ...v, value: v.type ?? "Error" }));
  const breadcrumbs = (event.breadcrumbs ?? [])
    .map((b) => safeBreadcrumb(b))
    .filter((b): b is Breadcrumb => b !== null);
  const { request: _request, extra: _extra, message, ...rest } = event;
  return {
    ...rest,
    ...(message && !values ? { message: "(message removed)" } : {}),
    ...(values ? { exception: { ...event.exception, values } } : {}),
    ...(event.user?.id !== undefined ? { user: { id: event.user.id } } : {}),
    breadcrumbs,
  } as T;
}
