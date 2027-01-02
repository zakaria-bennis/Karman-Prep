import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { CACHE_PATH, UNREADABLE, patchWorkerSource } from "../../../scripts/build/patch-cf-worker.mjs";
import { SHARED_CACHE_PATH } from "@/lib/cache/shared";

const dir = mkdtempSync(path.join(tmpdir(), "kp-worker-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** A stand-in for OpenNext's worker.js: its fetch says which path reached the app. */
const FAKE = `export default {
  async fetch(request) { return new Response("app " + new URL(request.url).pathname); },
};
`;

async function patchedWorker(source = FAKE) {
  const out = patchWorkerSource(source) as string;
  const file = path.join(dir, `worker-${randomUUID()}.mjs`);
  writeFileSync(file, out);
  return (await import(pathToFileURL(file).href)).default as {
    fetch(r: Request, env: unknown, ctx: unknown): Promise<Response> | Response;
    scheduled(event: { cron: string }, env: object, ctx: object): Promise<void>;
  };
}

describe("the Worker's front door", () => {
  it("keeps the same path as the shared cache", () => {
    expect(CACHE_PATH).toBe(SHARED_CACHE_PATH);
  });

  it("answers 404 for the shared cache's path before the app runs", async () => {
    const worker = await patchedWorker();
    for (const p of ["/__kp-cache", "/__kp-cache/", "/__kp-cache/abc/daily-pick-math-2026-12-03"]) {
      const res = await worker.fetch(new Request("https://karmanprep.com" + p), {}, {});
      expect(res.status).toBe(404);
      expect(await res.text()).toBe("");
    }
  });

  it("sends an address nobody can read to the page for what we do not have", async () => {
    const worker = await patchedWorker();
    for (const p of ["/pricing%", "/%E0%A4%A", "/%"]) {
      const res = await worker.fetch(new Request("https://karmanprep.com" + p), {}, {});
      expect(await res.text()).toBe("app " + UNREADABLE);
    }
    const fine = await worker.fetch(new Request("https://karmanprep.com/caf%C3%A9"), {}, {});
    expect(await fine.text()).toBe("app /caf%C3%A9");
  });

  it("passes every other path to the app, and keeps the cron handler", async () => {
    const worker = await patchedWorker();
    for (const p of ["/", "/__kp-cachex", "/pricing"]) {
      const res = await worker.fetch(new Request("https://karmanprep.com" + p), {}, {});
      expect(await res.text()).toBe("app " + p);
    }
    expect(typeof worker.scheduled).toBe("function");
  });

  it("keeps a scheduled job going until its work is done", async () => {
    const worker = await patchedWorker(`export default {
  async fetch(request) {
    await new Promise((r) => setTimeout(r, 30));
    globalThis.cronDone = request.method + " " + new URL(request.url).pathname;
    return new Response("ok");
  },
};
`);
    await worker.scheduled({ cron: "0 * * * *" }, { CRON_SECRET: "made-up" }, {});
    expect((globalThis as { cronDone?: string }).cronDone).toBe("POST /api/cron/trial-reminders");
  });

  it("refuses a worker.js of an unexpected shape", () => {
    expect(patchWorkerSource("export const x = 1;")).toBeNull();
  });
});
