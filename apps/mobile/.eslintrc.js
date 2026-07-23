const base = require("@seniorease/config/eslint-preset.js");

module.exports = {
  ...base,
  root: true,
  plugins: [...(base.plugins ?? []), "react-native-a11y"],
  ignorePatterns: [...(base.ignorePatterns ?? []), "dist/", ".expo/"],
};
