import nextConfig from "eslint-config-next";

const config = [...nextConfig, { ignores: [".next-e2e/**", "playwright-report/**", "test-results/**"] }];

export default config;
