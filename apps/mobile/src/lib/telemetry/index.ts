import * as Sentry from "@sentry/react-native";
import PostHog from "posthog-react-native";
import {
  safeBreadcrumb,
  safeEvent,
  safeProps,
  type EventProps,
  type TelemetryEvent,
} from "./privacy";

export { EVENTS, type TelemetryEvent } from "./privacy";

/**
 * Crash reports (Sentry) and product analytics (PostHog). Both stay off unless their public
 * key is set for the build, so development and tests send nothing. What they may carry is
 * decided in ./privacy.ts: never message content, never the phone number.
 */

// Expo inlines EXPO_PUBLIC_* variables at build time, so they must be read by name.
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
const ENVIRONMENT = process.env.EXPO_PUBLIC_APP_ENV || "development";

let posthog: PostHog | null = null;

/** Starts both tools once, before the first screen. */
export function initTelemetry() {
  if (SENTRY_DSN && !Sentry.getClient()) {
    Sentry.init({
      dsn: SENTRY_DSN,
      environment: ENVIRONMENT,
      sendDefaultPii: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
      reportAccessibilityIdentifier: false,
      // A small share of screens and requests timed, for cold start and slow-screen alerts.
      tracesSampleRate: ENVIRONMENT === "production" ? 0.05 : 0.5,
      beforeBreadcrumb: (crumb) => safeBreadcrumb(crumb),
      beforeSend: (event) => safeEvent(event),
    });
  }
  if (POSTHOG_KEY && !posthog) {
    posthog = new PostHog(POSTHOG_KEY, {
      host: POSTHOG_HOST,
      captureAppLifecycleEvents: true,
      enableSessionReplay: false,
      personProfiles: "identified_only",
      // The phone's name is often its owner's name.
      customAppProperties: (properties) => ({ ...properties, $device_name: null }),
    });
    posthog.register({ environment: ENVIRONMENT });
  }
}

/** Sends one product event. Properties are limited to numbers, booleans and short tokens. */
export function track(event: TelemetryEvent, props?: EventProps) {
  posthog?.capture(event, safeProps(props));
}

/** Ties later reports to the member's random id, never their phone number. */
export function identify(memberId: string | null) {
  if (memberId) {
    Sentry.setUser({ id: memberId });
    posthog?.identify(memberId);
  } else {
    Sentry.setUser(null);
    posthog?.reset();
  }
}

/** The member's choice to share usage analytics. Crash reports are not affected. */
export async function setAnalyticsEnabled(enabled: boolean) {
  if (!posthog) return;
  if (enabled) await posthog.optIn();
  else await posthog.optOut();
}

/** Wraps the root component so render crashes are reported. */
export const withCrashReporting = Sentry.wrap;
