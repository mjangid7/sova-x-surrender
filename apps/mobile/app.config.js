// Build-time checks on top of app.json. A staging or production build must point at a real
// Supabase project: without one the app would fall back to the development login (code
// 123456, any number), so the build stops here instead.
const STORE_ENVS = ["staging", "production"];

module.exports = ({ config }) => {
  const appEnv = process.env.EXPO_PUBLIC_APP_ENV || "development";
  if (STORE_ENVS.includes(appEnv)) {
    // The site URL carries the privacy policy, terms and grievance officer, which the
    // app must link to.
    const missing = [
      "EXPO_PUBLIC_SUPABASE_URL",
      "EXPO_PUBLIC_SUPABASE_ANON_KEY",
      "EXPO_PUBLIC_SITE_URL",
    ].filter((name) => !process.env[name]);
    if (missing.length)
      throw new Error(`A ${appEnv} build needs ${missing.join(" and ")} (set them in EAS).`);
    if (process.env.EXPO_PUBLIC_AGENT_URL)
      throw new Error(
        `EXPO_PUBLIC_AGENT_URL is development-only; a ${appEnv} build reaches the agent through the backend.`,
      );
  }
  return config;
};
