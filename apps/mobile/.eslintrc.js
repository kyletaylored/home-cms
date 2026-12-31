module.exports = {
  extends: "expo",
  ignorePatterns: ["/dist/*"],
  rules: {
    // eslint-config-expo targets an older @typescript-eslint that still had
    // this rule; the workspace's hoisted (newer) version removed it in favor
    // of @typescript-eslint/no-empty-object-type and friends.
    "@typescript-eslint/ban-types": "off",
    // Made for React Compiler, which this app doesn't use.
    "react-hooks/immutability": "off",
    "react-hooks/purity": "off",
    "react-hooks/refs": "off",
    "react-hooks/set-state-in-effect": "off",
  },
  overrides: [
    {
      files: ["metro.config.js", "babel.config.js", "tailwind.config.js"],
      env: { node: true },
    },
    {
      // The hoisted plugin (v8) crashes on a mapped type parsed by eslint-config-expo's parser (v7).
      files: ["lib/api/contract.ts"],
      rules: { "@typescript-eslint/no-unused-vars": "off" },
    },
  ],
};
