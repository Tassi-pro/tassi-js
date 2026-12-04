import { defineConfig } from "tsup";

import pkg from "./package.json";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  target: "node18",
  sourcemap: true,
  define: { __TASSI_VERSION__: JSON.stringify(pkg.version) },
});
