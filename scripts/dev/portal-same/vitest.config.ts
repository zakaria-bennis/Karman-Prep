import { defineConfig } from "vitest/config";
import path from "node:path";

/** The dump beside this file is not one of the tests: run.sh runs it, in the old code and in the new. */
const root = process.env.PORTAL_SAME_ROOT ?? process.cwd();
export default defineConfig({
  root,
  test: {
    include: ["scripts/dev/portal-same/portal.dump.ts"],
    environment: "node",
    testTimeout: 180_000,
    fileParallelism: false,
  },
  resolve: { alias: { "@": path.resolve(root, "src") } },
});
