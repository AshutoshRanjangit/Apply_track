export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      ".npm-cache/**",
      ".local/**",
      "test-results/**",
    ],
  },
  {
    files: ["**/*.mjs", "**/*.js"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    rules: {
      "no-debugger": "error",
      "no-dupe-keys": "error",
      "no-unreachable": "error",
      "valid-typeof": "error",
    },
  },
];
