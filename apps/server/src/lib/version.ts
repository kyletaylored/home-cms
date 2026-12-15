import pkg from "../../package.json";

/**
 * The running app version. Single source of truth is apps/server/package.json;
 * a build can override it with the APP_VERSION env var (build time only: in a built app next.config.mjs
 * inlines the value, so setting APP_VERSION at runtime has no effect). The Docker release build stamps
 * the git tag without its leading "v".
 */
export const APP_VERSION: string = process.env.APP_VERSION || pkg.version;
