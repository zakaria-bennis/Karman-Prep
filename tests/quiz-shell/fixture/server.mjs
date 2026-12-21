// Quiz shell fixture: the real shell with local grading; only server actions and platform
// modules are replaced. No test route ships in Next. QUIZ_FIXTURE_HOST=0.0.0.0 serves it on the
// local network so a real iPhone or iPad can open it.
import { createViteServer as createServer } from "vitest/node";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
const root = process.cwd();
const fixture = path.join(root, "tests/quiz-shell/fixture");
const calculatorFixture = path.join(root, "tests/calculator/fixture");
const server = await createServer({
  configFile: false,
  root: fixture,
  publicDir: path.join(root, "public"),
  server: {
    host: process.env.QUIZ_FIXTURE_HOST ?? "127.0.0.1",
    port: Number(process.env.QUIZ_FIXTURE_PORT ?? 4319),
    strictPort: true,
    // node_modules may be a link to another checkout's (a worktree): its real place is allowed
    // too, or the math fonts are refused and every piece of math falls back to a plain font.
    fs: { allow: [root, realpathSync(path.join(root, "node_modules"))] },
  },
  resolve: {
    alias: [
      { find: "@/app/learn/saved-question-actions", replacement: path.join(fixture, "actions.ts") },
      { find: "@clerk/nextjs", replacement: path.join(calculatorFixture, "platform.tsx") },
      {
        find: "@/app/appearance/actions",
        replacement: path.join(calculatorFixture, "platform.tsx"),
      },
      { find: "@sentry/nextjs", replacement: path.join(calculatorFixture, "platform.tsx") },
      { find: "next/navigation", replacement: path.join(calculatorFixture, "platform.tsx") },
      { find: "next/link", replacement: path.join(calculatorFixture, "link.tsx") },
      { find: "@", replacement: path.join(root, "src") },
    ],
  },
  define: {
    "process.env.NODE_ENV": JSON.stringify("development"),
  },
});
// bank.html shows stored questions, one JSON object a line in a file outside the repository.
const bankFile = process.env.QUIZ_BANK_FILE;
if (bankFile) {
  const bank = readFileSync(bankFile, "utf8").trim().split("\n");
  server.middlewares.stack.unshift({
    route: "/bank-question",
    handle: (req, res) => {
      const line = bank[Number(req.url.replace("/", ""))];
      res.statusCode = line ? 200 : 404;
      res.setHeader("content-type", "application/json");
      res.end(line ?? "null");
    },
  });
}
await server.listen();
server.printUrls();
