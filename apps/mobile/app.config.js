// Build-time checks on top of app.json. A staging or production build must point at a real
// Supabase project: without one the app would fall back to the development login (code
// 123456, any number), so the build stops here instead.
const STORE_ENVS = ["staging", "production"];

module.exports = ({ config }) => {
  const appEnv = process.env.EXPO_PUBLIC_APP_ENV || "development";
  if (STORE_ENVS.includes(appEnv)) {
    const missing = ["EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_ANON_KEY"].filter(
      (name) => !process.env[name],
    );
    if (missing.length)
      throw new Error(`A ${appEnv} build needs ${missing.join(" and ")} (set them in EAS).`);
  }
  return config;
};
