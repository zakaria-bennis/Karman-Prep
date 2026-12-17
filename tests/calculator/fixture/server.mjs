// Browser integration fixture: real quiz components + the local math engine; only server
// persistence/navigation are replaced. No test route or backdoor ships in Next.
import { createViteServer as createServer } from "vitest/node";
import path from "node:path";
const root = process.cwd();
const fixture = path.join(root, "tests/calculator/fixture");
const server = await createServer({
  configFile: false,
  root: fixture,
  publicDir: path.join(root, "public"),
  server: {
    host: process.env.CALCULATOR_FIXTURE_HOST ?? "127.0.0.1",
    port: Number(process.env.CALCULATOR_FIXTURE_PORT ?? 4318),
    strictPort: true,
    fs: { allow: [root] },
  },
  resolve: {
    alias: [
      // The practice page's preview loader imports this server file (2026-12-04).
      {
        find: "@/app/learn/catalog-actions",
        replacement: path.join(fixture, "catalog-pool-actions.ts"),
      },
      {
        find: "@/app/learn/catalog-quiz-actions",
        replacement: path.join(fixture, "catalog-actions.ts"),
      },
      { find: "@clerk/nextjs", replacement: path.join(fixture, "platform.tsx") },
      { find: "@/app/appearance/actions", replacement: path.join(fixture, "platform.tsx") },
      { find: "@/app/learn/quiz-actions", replacement: path.join(fixture, "actions.ts") },
      // The shared quiz shell's saved-question actions (founder-approved test-only change).
      {
        find: "@/app/learn/saved-question-actions",
        replacement: path.join(root, "tests/quiz-shell/fixture/actions.ts"),
      },
      // The quiz's live landscape: the plain backdrop here (no-landscape.tsx says why).
      {
        find: "@/components/portal/PortalFlight",
        replacement: path.join(fixture, "no-landscape.tsx"),
      },
      { find: "@sentry/nextjs", replacement: path.join(fixture, "platform.tsx") },
      { find: "next/navigation", replacement: path.join(fixture, "platform.tsx") },
      { find: "next/link", replacement: path.join(fixture, "link.tsx") },
      {
        find: "@/app/learn/daily-challenge-actions",
        replacement: path.join(fixture, "daily-actions.ts"),
      },
      { find: "@", replacement: path.join(root, "src") },
    ],
  },
  define: {
    "process.env.NODE_ENV": JSON.stringify("development"),
  },
});
await server.listen();
