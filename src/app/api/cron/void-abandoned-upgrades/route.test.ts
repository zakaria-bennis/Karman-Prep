// The daily billing job (review of PR 406, 2026-12-17): voids abandoned upgrades and pauses Cohort
// installment plans canceled early once their paid time is over. Refused without the cron secret,
// run with it, and wired into the worker's schedule.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, expect, it, vi } from "vitest";

const sweep = vi.hoisted(() => vi.fn(async () => ["in_1", "in_2"]));
vi.mock("@/lib/portal/upgrade-payment", () => ({ sweepAbandonedUpgrades: sweep }));
const installments = vi.hoisted(() => vi.fn(async () => 3));
vi.mock("@/lib/billing/installments-ended", () => ({ sweepEndedInstallments: installments }));
vi.mock("@/lib/observability/cron", () => ({
  withCronInstrumentation: (_name: string, handler: unknown) => handler,
}));
const { POST } = await import("./route");

const call = (auth?: string) =>
  POST(
    new Request("https://example.invalid/api/cron/void-abandoned-upgrades", {
      method: "POST",
      headers: auth ? { authorization: auth } : {},
    })
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it("is refused without the cron secret, with a wrong one, and when none is set", async () => {
  vi.stubEnv("CRON_SECRET", "s3cret");
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "");
  expect((await call("Bearer ")).status).toBe(401);
  expect(sweep).not.toHaveBeenCalled();
  expect(installments).not.toHaveBeenCalled();
});

it("runs both steps with the secret and says how many", async () => {
  vi.stubEnv("CRON_SECRET", "s3cret");
  const res = await call("Bearer s3cret");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ voided: 2, installmentPlansRead: 3 });
});

it("one step failing still runs the other, and the job reports the failure", async () => {
  vi.stubEnv("CRON_SECRET", "s3cret");
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  sweep.mockRejectedValueOnce(new Error("Synthetic Stripe outage"));
  const res = await call("Bearer s3cret");
  expect(res.status).toBe(500);
  expect(await res.json()).toEqual({ voided: null, installmentPlansRead: 3 });
  expect(installments).toHaveBeenCalledTimes(1);
  err.mockRestore();
});

it("is on the worker's schedule and in wrangler's crons", () => {
  const root = path.resolve(__dirname, "../../../../..");
  const patch = readFileSync(path.join(root, "scripts/build/patch-cf-worker.mjs"), "utf8");
  expect(patch).toMatch(
    /"0 7 \* \* \*":\s*\{ path: "\/api\/cron\/void-abandoned-upgrades", method: "POST" \}/
  );
  expect(readFileSync(path.join(root, "wrangler.toml"), "utf8")).toContain('"0 7 * * *"');
});
