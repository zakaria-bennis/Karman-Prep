import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// ============================================================
// Playwright e2e config.
//
// Pairs with the dev-only auth bypass (src/lib/auth/dev-auth.ts)
// and the seed fixtures (scripts/seed-dev.mjs). The webServer
// block below boots `next dev` with DEV_IMPERSONATE_CLERK_ID set
// to the seeded admin so tests can immediately drive admin-only
// flows like the impersonation switcher.
//
// Tests assume `npm run seed:dev` has populated the fixtures.
// `tests/e2e/global-setup.ts` runs it once before the suite.
//
// Run locally:
//   npm run test:e2e        (PW_CHANNEL=chrome to use the installed Chrome)
// CI: .github/workflows/e2e.yml, against a fresh local Supabase stack.
// ============================================================

// A CI machine has no graphics card, so Chromium draws WebGL in software, under frosted glass: with every
// portal page drawing a WebGL landscape the suite went from one minute to past its
// 20-minute limit. So the E2E suite runs with WebGL off: the landscape, the Library's sky and the exam's
// last-question transitions keep their plain fallback, and reduced motion holds the rest of the page still.
// No test here checks the motion; scripts/dev/motion-sheet.mjs watches it. The `evidence` project below
// (tests/evidence, run by portal-evidence.yml) turns WebGL on, in software, to photograph the landscape.
const STILL = { reducedMotion: "reduce" } as const;
const NO_WEBGL = { launchOptions: { args: ["--disable-webgl", "--disable-webgl2"] } };
const SOFTWARE_WEBGL = {
  launchOptions: {
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  },
};

const PORT = Number(process.env.E2E_PORT ?? 3000);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
const FAKE_STRIPE = process.env.FAKE_STRIPE_URL ?? "http://localhost:4242";

export default defineConfig({
  // `tests/visual/` lives alongside `tests/e2e/`. The visual
  // suite is opt-in via the `visual` project so `npm run test:e2e`
  // stays fast.
  testDir: "./tests",
  globalSetup: "./tests/e2e/global-setup.ts",
  // One worker, one test at a time: every test shares one `next dev` server.
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // One retry: a second try runs on pages that are already compiled. More only multiplied the time a
  // truly broken test burned.
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  // On CI a second reporter prints a line as each test starts, so a run stopped at its time limit still
  // names the test it was in (tests/reporters/started.ts).
  reporter: process.env.CI ? [["list"], ["./tests/reporters/started.ts"]] : "list",
  // GitHub stops an E2E job at 20 minutes (e2e.yml) and a stopped job keeps no log and uploads no
  // pictures or report (PR 603, Dec 9 and 10). Playwright ends the run itself first (at 12 minutes in e2e.yml), so
  // the slow or stuck tests are named, the run fails with its log, and the upload steps still run. CI
  // runs the suite in four parts; a hard stop at 14 minutes in e2e.yml covers a browser that hangs.
  globalTimeout: process.env.CI ? 17 * 60_000 : 0,
  // Every route compiles on its first visit under `next dev`: up to about 20 seconds for the student
  // portal on a CI runner (2026-11-23), and the slowest test took 14 seconds. 90 seconds leaves room
  // for a few first compiles in one test without letting a broken test burn minutes.
  timeout: 90_000,
  // The portals now load the flown landscape and more styles, so a route's first compile under
  // `next dev` in CI can pass five seconds. Give each expectation room for that first compile.
  expect: { timeout: 15_000 },
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    // The student portal's first-run tour (tour/Tour.tsx) covers the page until it is closed, and it
    // opens in every new browser. Each test starts as a student who has already seen it (the key is
    // TOUR_KEY in tour/tourStore.ts); the tour's own behavior is covered by Tour.test.tsx.
    storageState: {
      cookies: [],
      origins: [{ origin: BASE_URL, localStorage: [{ name: "kp:tour-done", value: "1" }] }],
    },
  },
  projects: [
    // ── Default projects (fast, run on `npm run test:e2e` /
    //    `npm run test:visual`). Chromium only — daily dev cadence.
    {
      name: "e2e",
      testDir: "./tests/e2e",
      // PW_CHANNEL=chrome runs the suite in the installed Google Chrome when Playwright's own
      // Chromium is not downloaded (a laptop); CI installs Playwright's Chromium and leaves it unset.
      use: {
        ...devices["Desktop Chrome"],
        ...STILL,
        ...NO_WEBGL,
        ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
      },
    },
    // Pictures and frame counts of the portals' landscape, with WebGL on (portal-evidence.yml).
    {
      name: "evidence",
      testDir: "./tests/evidence",
      use: { ...devices["Desktop Chrome"], ...SOFTWARE_WEBGL },
    },
    {
      name: "visual",
      testDir: "./tests/visual",
      use: { ...devices["Desktop Chrome"] },
    },

    // ── Cross-browser coverage (opt-in via --project=<name> or
    //    `npm run test:e2e:all` / `test:visual:all`). Firefox and
    //    WebKit catch CSS-engine + Web-API differences Chromium
    //    hides. WebKit ≈ Safari's engine but not 100% — real
    //    iOS Safari behavior still needs a real device.
    {
      name: "e2e-firefox",
      testDir: "./tests/e2e",
      testIgnore: /calculator-smoke/,
      use: { ...devices["Desktop Firefox"], ...STILL },
    },
    {
      name: "e2e-webkit",
      testDir: "./tests/e2e",
      testIgnore: /calculator-smoke/,
      use: { ...devices["Desktop Safari"], ...STILL },
    },
    {
      name: "visual-firefox",
      testDir: "./tests/visual",
      // Visual specs that pull a single static persona at desktop
      // don't need re-running per engine — keep it scoped to the
      // page-level snapshot file. States/tokens/timing specs lean
      // on Chromium-only computed styles.
      testMatch: /snapshots\.spec\.ts/,
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "visual-webkit",
      testDir: "./tests/visual",
      testMatch: /snapshots\.spec\.ts/,
      use: { ...devices["Desktop Safari"] },
    },

    // ── Mobile emulation. Playwright's device profiles set touch,
    //    DPR, and viewport correctly — enough for layout / touch-
    //    event bugs. Doesn't replicate real iOS Safari quirks
    //    (scroll bounce, momentum) or real touch latency.
    {
      name: "mobile-chrome",
      testDir: "./tests/visual",
      testMatch: /snapshots\.spec\.ts/,
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "mobile-safari",
      testDir: "./tests/visual",
      testMatch: /snapshots\.spec\.ts/,
      use: { ...devices["iPhone 14"] },
    },
  ],
  // Auto-start the dev server with the bypass set to the admin
  // seed persona. Tests that need a different persona impersonate
  // through the UI (mirroring how a real admin would).
  webServer: [
    // The made-up Stripe (tests/e2e/support/fake-stripe): the site's calls to Stripe go to it, so the
    // payment tests pay without money and without a key.
    {
      command: "npx tsx tests/e2e/support/fake-stripe/server.ts",
      url: `${FAKE_STRIPE}/_test/state`,
      reuseExistingServer: !process.env.CI,
      env: {
        FAKE_STRIPE_PORT: new URL(FAKE_STRIPE).port,
        FAKE_STRIPE_URL: FAKE_STRIPE,
        FAKE_STRIPE_HOOK: `${BASE_URL}/api/stripe/webhook`,
        STRIPE_WEBHOOK_SECRET: "whsec_made_up",
      },
    },
    {
      command: "npm run dev:next",
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // CI prints the server's request lines ("GET /admin/crm 200 in 41s (compile: 38s ...)"), so a slow
      // run shows which page was slow and why.
      stdout: process.env.CI ? "pipe" : "ignore",
      env: {
        DEV_IMPERSONATE_CLERK_ID: "dev_seed_admin",
        FAKE_STRIPE_URL: FAKE_STRIPE,
        NODE_OPTIONS: `--require ${path.join(__dirname, "tests/e2e/support/fake-stripe/into-next.cjs")}`,
        STRIPE_SECRET_KEY: "sk_test_made_up",
        NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_made_up",
        STRIPE_WEBHOOK_SECRET: "whsec_made_up",
        CRON_SECRET: "made-up-secret-for-the-tests",
      },
    },
  ],
});
