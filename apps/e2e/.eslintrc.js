const base = require("@seniorease/config/eslint-preset.js");

module.exports = {
  ...base,
  root: true,
  ignorePatterns: [...base.ignorePatterns, "playwright-report/", "test-results/"],
  overrides: [{ files: ["*.cjs"], rules: { "@typescript-eslint/no-var-requires": "off" } }],
};
