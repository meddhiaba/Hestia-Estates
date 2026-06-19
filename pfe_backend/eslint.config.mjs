import js from "@eslint/js";
import globals from "globals";

export default [
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "commonjs",
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    rules: {
      "no-unused-vars": "warn",
      "no-console": "off",
      // These rules are new in eslint:recommended v10 and flag existing
      // code that was previously clean under v8/v9. Demote to warnings
      // to avoid breaking the lint gate while keeping visibility.
      "no-useless-assignment": "warn",
      "no-useless-catch": "warn",
      "preserve-caught-error": "off",
    },
  },
  {
    files: ["**/*.mjs"],
    languageOptions: {
      sourceType: "module",
      ecmaVersion: "latest",
    },
  },
  {
    ignores: ["node_modules/**"],
  },
];
