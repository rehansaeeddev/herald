/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
    ecmaFeatures: { jsx: true },
  },
  env: { browser: true, node: true, es2022: true },
  plugins: ["@typescript-eslint", "react-hooks"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:react-hooks/recommended",
    "prettier",
  ],
  globals: {
    shopify: "readonly",
  },
  ignorePatterns: [
    "build/**",
    "node_modules/**",
    ".react-router/**",
    "public/**",
    "extensions/**",
  ],
  rules: {
    // Type-checking is handled by `npm run typecheck` (tsc); keep eslint focused
    // on lint smells and surface unused symbols as warnings, not build failures.
    "no-unused-vars": "off",
    "@typescript-eslint/no-unused-vars": [
      "warn",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
    "@typescript-eslint/no-explicit-any": "warn",
  },
};
