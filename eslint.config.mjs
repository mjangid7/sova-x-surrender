import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "**/.turbo/**",
      "**/next-env.d.ts",
      "design/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  {
    // The privacy wall, layer 3 (docs/implementation/05-security-and-privacy.md): mediator
    // code may not import anything that reaches a member's private data.
    // Match code is held to the same rule: nothing from Me is used for matching.
    files: [
      "packages/server/src/us/**",
      "supabase/functions/us/**",
      "packages/server/src/match/**",
      "supabase/functions/match/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/me", "**/me/**", "**/jobs", "**/jobs/**", "**/account", "**/account/**"],
              message: "Mediator code must not reach private data (privacy wall, layer 3).",
            },
            {
              group: ["**/_shared/setup*"],
              importNames: ["coachSql"],
              message: "Shared and Match code never connect as coach_service.",
            },
          ],
        },
      ],
    },
  },
);
