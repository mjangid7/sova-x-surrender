import globals from "globals";
import root from "../../eslint.config.mjs";

export default [
  ...root,
  { ignores: [".expo/**", "dist/**", "expo-env.d.ts"] },
  { languageOptions: { globals: { ...globals.browser } } },
];
