import nextPlugin from "@next/eslint-plugin-next";
import globals from "globals";
import root from "../../eslint.config.mjs";

export default [
  ...root,
  // The app's web build, copied in at build time.
  { ignores: ["public/app/**"] },
  { files: ["scripts/**/*.mjs"], languageOptions: { globals: { ...globals.node } } },
  {
    plugins: { "@next/next": nextPlugin },
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
    },
  },
];
