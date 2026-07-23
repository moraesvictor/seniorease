const base = require("@seniorease/config/eslint-preset.js");

module.exports = {
  ...base,
  root: true,
  env: { ...base.env, node: true },
};
