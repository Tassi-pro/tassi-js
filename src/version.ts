declare const __TASSI_VERSION__: string;

/** Injected from package.json at build time: never edit it by hand. */
export const VERSION: string = typeof __TASSI_VERSION__ === "string" ? __TASSI_VERSION__ : "0.0.0-dev";
