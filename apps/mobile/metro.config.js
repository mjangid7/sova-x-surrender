// Metro with Sentry's serializer, so crash reports from release builds map back to the
// source (debug ids and source maps). Otherwise Expo's defaults.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro loads this file as CommonJS.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
