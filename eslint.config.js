import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "dist-3d-e2e", "dist-3d-assets", "docs/**", ".claude/worktrees/**", "ios/DerivedData.backup.*/**", "ios/DerivedData/**", "ios/**/.build/**", "android/**/build/**"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  {
    files: ["tailwind.config.ts"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // shadcn/ui, Radix wrappers, and small colocated UI helpers export pure
    // formatting functions alongside components; this rule is about Fast Refresh
    // ergonomics (dev-only), not runtime correctness.
    files: ["src/components/ui/**/*.{ts,tsx}", "src/components/logging/SupersetIndicator.tsx"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
);
