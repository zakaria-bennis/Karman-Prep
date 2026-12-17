import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import {
  BUDGETS,
  EAGER_ROUTES,
  checkBundle,
  eagerCalculatorImports,
  formatBaseline,
  isEagerCalculatorFile,
  measureEagerCalculator,
  type BundleBaseline,
} from "../../../scripts/build/check-calculator-bundle.mjs";
import {
  TURBOPACK_FORMAT_NEXT,
  assertPinnedNext,
  eagerFiles,
  parseAsyncChunkGroups,
  parseWorkerCall,
  workerUrl,
} from "../../../scripts/build/turbopack-output.mjs";

const read = (name: string) =>
  readFileSync(`scripts/build/__fixtures__/turbopack-16.5.1/${name}`, "utf8");
const expected = JSON.parse(read("expected.json"));

it("AR-66 the output format is pinned to Next 16.5.1 and another version fails loudly", () => {
  expect(TURBOPACK_FORMAT_NEXT).toBe("16.5.1");
  expect(JSON.parse(readFileSync("node_modules/next/package.json", "utf8")).version).toBe("16.5.1");
  expect(() => assertPinnedNext("16.5.1")).not.toThrow();
  expect(() => assertPinnedNext("16.5.2")).toThrow(
    "Turbopack output format is pinned to Next 16.5.1; installed 16.5.2: re-capture scripts/build/__fixtures__/turbopack-16.5.2/ and update turbopack-output.mjs"
  );
});

it("AR-32 parseAsyncChunkGroups returns the recorded chunk list of the quiz-host import", () => {
  expect(parseAsyncChunkGroups(read("async-import.txt"))).toEqual(expected.asyncChunkGroups);
  expect(parseAsyncChunkGroups("console.log(1)")).toEqual([]);
});

it("AR-66 parseWorkerCall returns the recorded bootstrap and chunks", () => {
  expect(parseWorkerCall(read("worker-call.txt"))).toEqual(expected.workerCall);
  expect(expected.workerCall.bootstrap).toMatch(/^static\/chunks\/turbopack-worker-[\w-]+\.js$/);
  expect(parseWorkerCall("new Worker(url)")).toBeNull();
});

it("AR-66 workerUrl appends the chunk list after #params= as the runtime helper encodes it", () => {
  expect(workerUrl("http://localhost:8787", expected.workerCall)).toBe(expected.workerUrl);
  expect(expected.workerUrl).toMatch(
    /^http:\/\/localhost:8787\/_next\/static\/chunks\/turbopack-worker-.+#params=/
  );
});

it("AR-32 eagerFiles lists the route's entry JS and CSS and none of the lazy group", () => {
  const eager = eagerFiles(read("page_client-reference-manifest.js"), "/learn/diagnostic/page");
  expect(eager).toEqual(expected.eagerFiles);
  expect(eager).toContain(expected.probeChunk);
  // the deployment id 16.5.1 adds to each chunk's address (?dpl=) is not part of the file
  expect(eager.every((f: string) => !f.includes("?"))).toBe(true);
  for (const file of expected.asyncChunkGroups.flat()) expect(eager).not.toContain(file);
});

const noise = (bytes: number) => randomBytes(bytes).toString("base64");
const asset = (file: string) => `.open-next/assets/_next/${file}`;

/** A temp dir holding the recorded Turbopack 16.5.1 output shapes as an OpenNext build. */
function syntheticBuild(edit?: (files: Map<string, string>) => void): string {
  const files = new Map<string, string>();
  const manifest = read("page_client-reference-manifest.js");
  for (const route of EAGER_ROUTES) {
    files.set(
      `.open-next/server-functions/default/.next/server/app${route}_client-reference-manifest.js`,
      manifest.replaceAll("/learn/diagnostic/page", route)
    );
  }
  for (const file of expected.eagerFiles as string[]) {
    files.set(asset(file), file === expected.probeChunk ? read("async-import.txt") : "/* eager */");
  }
  const group: string[] = expected.asyncChunkGroups[0];
  for (const file of group) files.set(asset(file), "/* lazy */");
  files.set(
    asset(group[0]),
    `${files.get(asset(group[0]))}${read("worker-call.txt")}karman-calculator:lazy-chunk`
  );
  files.set(asset(group.at(-1)!), `${files.get(asset(group.at(-1)!))}mq-root-block`);
  files.set(asset(expected.workerCall.bootstrap), "/* bootstrap */");
  const chunks: string[] = expected.workerCall.chunks;
  for (const file of chunks) files.set(asset(file), files.get(asset(file)) ?? "/* chunk */");
  files.set(asset(chunks.at(-1)!), `${files.get(asset(chunks.at(-1)!))}karman-compute`);
  files.set(asset("static/media/compute.worker.0.ts"), "karman-compute");
  edit?.(files);
  const root = mkdtempSync(join(tmpdir(), "calculator-bundle-"));
  for (const [path, text] of files) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const lax: BundleBaseline = {
  next: "16.5.1",
  eagerGzipBytes: 1e9,
  lazyGzipBytes: 1e9,
  workerGzipBytes: 1e9,
  perf: null,
};
// The synthetic builds pass the eager size in, so they never measure this repository's source.
const EAGER = 9000;
const problems = async (root: string, baseline = lax, eagerGzipBytes = EAGER) =>
  (await checkBundle({ root, baseline, eagerGzipBytes })).problems;
const eagerJs = () => expected.eagerFiles.find((f: string) => f.endsWith(".js"));

it("AR-32 a clean build passes and the lazy group is found by its sentinel", async () => {
  const root = syntheticBuild();
  const report = await checkBundle({ root, baseline: lax, eagerGzipBytes: EAGER });
  expect(report.problems).toEqual([]);
  expect(report.worker).toEqual(expected.workerCall);
  expect(report.measured.eagerGzipBytes).toBe(EAGER);
});

it("AR-32 the positive control fails when no lazy group holds the sentinel and mq-root-block", async () => {
  const root = syntheticBuild((f) => {
    for (const [k, v] of f) f.set(k, v.replaceAll("karman-calculator:lazy-chunk", ""));
  });
  expect(await problems(root)).toContain(
    "AR-32 positive control: no lazy chunk group contains karman-calculator:lazy-chunk and mq-root-block"
  );
});

it("AR-32 the sentinel or mq-root-block in the server handler or an eager file fails", async () => {
  const root = syntheticBuild((f) => {
    f.set(".open-next/server-functions/default/handler.mjs", "karman-calculator:lazy-chunk");
    f.set(asset(eagerJs()), `${f.get(asset(eagerJs()))}mq-root-block`);
  });
  const found = await problems(root);
  expect(found).toContain(
    "AR-32 karman-calculator:lazy-chunk found in .open-next/server-functions/default/handler.mjs"
  );
  expect(found).toContain(
    `AR-32 mq-root-block found in eager file ${eagerJs()} of /learn/diagnostic/page`
  );
});

it("AR-33 each gzip budget fails above its limit", async () => {
  const [lazy, chunk] = [expected.asyncChunkGroups[0][0], expected.workerCall.chunks[0]];
  const root = syntheticBuild((f) => {
    f.set(asset(lazy), f.get(asset(lazy)) + noise(420_000));
    f.set(asset(chunk), noise(270_000));
  });
  const text = (await problems(root, lax, BUDGETS.eagerGzipBytes + 1)).join("\n");
  expect(text).toMatch(/^AR-33 eager calculator code: 10241 gzip bytes, budget 10240$/m);
  expect(text).toMatch(/^AR-33 lazy chunk group: \d+ gzip bytes, budget 409600$/m);
  expect(text).toMatch(/^AR-33 worker: \d+ gzip bytes, budget 256000$/m);
});

it("AR-33 growth over 10% fails until the baseline is updated, from a committed 0 too", async () => {
  const lazy = expected.asyncChunkGroups[0][0];
  const root = syntheticBuild((f) => f.set(asset(lazy), f.get(asset(lazy)) + noise(4_000)));
  const measured = (await checkBundle({ root, baseline: lax, eagerGzipBytes: EAGER })).measured;
  const text = async (patch: Partial<BundleBaseline>) =>
    (await problems(root, { ...lax, ...measured, ...patch })).join("\n");
  expect(await text({ lazyGzipBytes: Math.floor(measured.lazyGzipBytes / 1.2) })).toMatch(
    /^AR-33 lazyGzipBytes grew to \d+ from \d+ \(over 10%\); update docs\/calculator-bundle-baseline\.json in this PR with --update-baseline$/m
  );
  expect(await text({})).toBe("");
  expect(await text({ workerGzipBytes: 0 })).toMatch(
    /^AR-33 workerGzipBytes grew to \d+ from 0 \(over 10%\)/m
  );
  expect(await text({ eagerGzipBytes: 8000 })).toContain(
    "AR-33 eagerGzipBytes grew to 9000 from 8000 (over 10%)"
  );
});

it("AR-33 only the eager calculator modules and their CSS count as eager calculator code", () => {
  for (const path of [
    "src/components/calculator/CalculatorScope.tsx",
    "src/components/calculator/calculator.module.css",
    "src/components/calculator/calculator-chrome.generated.css",
    "src/lib/calculator-transfer/math-split.ts",
  ]) {
    expect(isEagerCalculatorFile(path), path).toBe(true);
  }
  for (const path of [
    "src/components/calculator/KarmanCalculator.ts",
    "src/components/calculator/host/quiz-host.tsx",
    "src/components/calculator/CalculatorScope.test.tsx",
    "src/lib/calculator-transfer/clipboard.ts",
    "src/lib/calculator/core/api/engine.ts",
    "src/components/learn/QuizTools.tsx",
  ]) {
    expect(isEagerCalculatorFile(path), path).toBe(false);
  }
});

it("AR-33 the eager entries are the value imports from outside the calculator, by name", () => {
  const file = (path: string, source: string) => ({ path, source });
  const imports = eagerCalculatorImports(process.cwd(), [
    file(
      "src/components/learn/Quiz.tsx",
      [
        'import { CalculatorScope, type CalculatorScopeProps } from "@/components/calculator/CalculatorScope";',
        'import type { QuestionKey } from "@/components/calculator/question-key";',
        'import { KarmanCalculator } from "@/components/calculator/KarmanCalculator";',
        'const lazy = () => import("@/components/calculator/host/quiz-host");',
      ].join("\n")
    ),
    file("src/components/learn/tools.ts", 'export * from "../calculator/question-key";'),
    file(
      "src/components/calculator/CalculatorWindow.tsx",
      'import { useCalculator } from "./bridge-context";'
    ),
  ]);
  expect(Object.fromEntries([...imports].map(([m, names]) => [m, [...names]]))).toEqual({
    "src/components/calculator/CalculatorScope.tsx": ["CalculatorScope"],
    "src/components/calculator/question-key.ts": ["*"],
  });
});

it("AR-33 the measured eager code bundles no lazy calculator module and stays in budget", async () => {
  const { gzipBytes, inputs } = await measureEagerCalculator();
  expect(inputs.length).toBeGreaterThan(0);
  for (const input of inputs) expect(isEagerCalculatorFile(input), input).toBe(true);
  expect(inputs).toContain("src/components/calculator/calculator-chrome.generated.css");
  expect(gzipBytes).toBeGreaterThan(0);
  expect(gzipBytes).toBeLessThanOrEqual(BUDGETS.eagerGzipBytes);
}, 30_000);

it("AR-66 a missing bootstrap or a missing worker marker fails and static/media .ts copies are ignored", async () => {
  expect(
    await problems(syntheticBuild((f) => f.delete(asset(expected.workerCall.bootstrap))))
  ).toContain(`AR-66 worker file ${expected.workerCall.bootstrap} missing`);
  expect(
    await problems(
      syntheticBuild((f) => f.set(asset(expected.workerCall.chunks.at(-1)), "/* chunk */"))
    )
  ).toContain("AR-66 no worker chunk contains karman-compute");
});

it("AR-33 the committed baseline is script-formatted and pinned to Next 16.5.1", async () => {
  const text = readFileSync("docs/calculator-bundle-baseline.json", "utf8");
  const baseline = JSON.parse(text);
  expect(Object.keys(baseline)).toEqual([
    "next",
    "eagerGzipBytes",
    "lazyGzipBytes",
    "workerGzipBytes",
    "perf",
  ]);
  expect(baseline.next).toBe("16.5.1");
  expect(await formatBaseline(baseline)).toBe(text);
});

it("AR-66 release.sh is the only deploy path and runs the checks between cf:build:release and cf:deploy", () => {
  const script = readFileSync("scripts/calculator/release.sh", "utf8");
  const at = [
    "set -euo pipefail",
    "npm run cf:build:release",
    "node scripts/build/check-calculator-bundle.mjs",
    "npx playwright test --config=playwright.cf-preview.config.ts",
    "npm run cf:deploy",
  ].map((s) => script.indexOf(s));
  expect(at.every((p, i) => p >= 0 && (i === 0 || p > at[i - 1]))).toBe(true);
  expect(statSync("scripts/calculator/release.sh").mode & 0o111).not.toBe(0);
  expect(
    execSync("git grep -l -e cf:deploy -- scripts .github", { encoding: "utf8" }).trim().split("\n")
  ).toEqual(["scripts/calculator/release.sh"]);
});

it("AR-66 CI runs for pull requests to main and checks the bundle after cf:build", () => {
  const ci = readFileSync(".github/workflows/ci.yml", "utf8");
  expect(ci).toMatch(/pull_request:\s*\n\s*branches: \[main\]/);
  expect(ci.indexOf("node scripts/build/check-calculator-bundle.mjs")).toBeGreaterThan(
    ci.indexOf("npm run cf:build")
  );
});
