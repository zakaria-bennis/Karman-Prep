// The real quiz shell with one part swapped: "./Choices" becomes ./IdeaChoices.tsx. Nothing in src/
// changes and nothing here ships. From the repository's root:
//   node prototypes/choice-buttons-1228/source/server.mjs
//   http://127.0.0.1:4331/?idea=A&q=math&mode=dark   idea A B C · q math read word table graph · mode dark light
import { createViteServer as createServer } from "vitest/node";
import { realpathSync } from "node:fs";
import path from "node:path";
const root = process.cwd();
const here = path.join(root, "prototypes/choice-buttons-1228/source");
const quiz = path.join(root, "tests/quiz-shell/fixture");
const platform = path.join(root, "tests/calculator/fixture/platform.tsx");
const server = await createServer({
  configFile: false,
  root: here,
  publicDir: path.join(root, "public"),
  cacheDir: path.join(root, "tmp/choice-buttons-vite"),
  server: {
    host: "127.0.0.1",
    port: Number(process.env.PORT ?? 4331),
    strictPort: true,
    fs: { allow: [root, realpathSync(path.join(root, "node_modules"))] },
  },
  resolve: {
    alias: [
      { find: /^\.\/Choices$/, replacement: path.join(here, "IdeaChoices.tsx") },
      { find: "@/app/learn/saved-question-actions", replacement: path.join(quiz, "actions.ts") },
      { find: "@clerk/nextjs", replacement: platform },
      { find: "@/app/appearance/actions", replacement: platform },
      { find: "@sentry/nextjs", replacement: platform },
      { find: "next/navigation", replacement: platform },
      { find: "next/link", replacement: path.join(root, "tests/calculator/fixture/link.tsx") },
      { find: "@", replacement: path.join(root, "src") },
    ],
  },
  define: { "process.env.NODE_ENV": JSON.stringify("development") },
});
await server.listen();
server.printUrls();
