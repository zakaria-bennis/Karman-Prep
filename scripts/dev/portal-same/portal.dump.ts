// What the student portal's loader answers, whole, as one JSON file per student, and beside it (.did.json)
// what it wrote and which errors it logged: run.sh makes them with the old code and with the new, and
// compares. Two kinds of student: the made-up ones of a local database (read only: any write is stopped
// here), and memory-student.ts's, two of them taught (memory-student-taught.ts).
//   PORTAL_SAME_OUT  the folder the files go in
//   PORTAL_SAME_NOW  the moment both loads are drawn at, in ms
//   PORTAL_SAME_WHO  the local database's students, by clerk id, comma separated (none: memory only)
import { mkdirSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { beforeAll, expect, it, vi } from "vitest";
import { memoryStudent } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const out = process.env.PORTAL_SAME_OUT!;
const now = Number(process.env.PORTAL_SAME_NOW);
const who = (process.env.PORTAL_SAME_WHO ?? "").split(",").filter(Boolean);

const state = vi.hoisted(() => ({
  client: null as unknown,
  clerkId: "",
  forget: [] as (() => void)[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: state.clerkId }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <A extends unknown[], T>(fn: (...args: A) => T) => {
    const kept = new Map<string, T>();
    state.forget.push(() => kept.clear());
    return (...args: A) => {
      const key = JSON.stringify(args);
      if (!kept.has(key)) kept.set(key, fn(...args));
      return kept.get(key)!;
    };
  },
}));

import { studentContextFor } from "@/lib/student/context";
import { loadPortalData, startPortalReads } from "@/lib/portal/load";

/** Every part in one order, and nothing lost on the way to JSON. */
function plain(v: unknown): unknown {
  if (v instanceof Date) return { date: v.toISOString() };
  if (v instanceof Map) return { map: [...v].map(([k, x]) => [plain(k), plain(x)]) };
  if (v instanceof Set) return { set: [...v].map(plain) };
  if (Array.isArray(v)) return v.map(plain);
  if (typeof v === "function") return "function";
  if (typeof v === "number" && !Number.isFinite(v)) return String(v);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
        .map((k) => [k, plain((v as Record<string, unknown>)[k])])
    );
  return v;
}

/** What a server keeps between requests (src/lib/cache/kept.ts), let go: each database is its own.
 *  Code from before it was kept has nothing to forget. */
const kept = Object.values(
  import.meta.glob<{ forgetKept(): void }>("../../../src/lib/cache/kept.ts")
);
const forgetKept = () => Promise.all(kept.map(async (load) => (await load()).forgetKept()));

/** `reset`: forgets what was asked and written so far. */
type Stats = { calls: number; asked: string[]; writes: string[]; reset: () => void };
const statsOf = (): Stats => {
  const stats: Stats = {
    calls: 0,
    asked: [],
    writes: [],
    reset: () => Object.assign(stats, { calls: 0, asked: [], writes: [] }),
  };
  return stats;
};
async function dump(name: string, clerkId: string, own: boolean, stats: Stats) {
  state.clerkId = clerkId;
  const said: string[] = [];
  const error = vi.spyOn(console, "error").mockImplementation((...a) => {
    said.push(a.map((x) => (x instanceof Error ? x.message : String(x))).join(" "));
  });
  for (const later of [false, true]) {
    for (const forget of state.forget) forget();
    await forgetKept();
    stats.reset();
    said.length = 0;
    const early = startPortalReads(clerkId, now, own);
    const ctx = await studentContextFor(clerkId, !own, early.onAccount);
    if (!ctx) throw new Error(`${name}: no such account`);
    const data = await loadPortalData(ctx, early, { sittings: later ? "later" : "now" });
    const [calls, asked] = [stats.calls, [...stats.asked]];
    const after = await (data as { sittingsLater?: Promise<unknown> }).sittingsLater;
    const whole = { ...data, sittingsLater: undefined } as Record<string, unknown>;
    // the sittings that came after are put back where the older code has them
    if (after) {
      const l = after as { sittings: unknown[]; failed: boolean };
      whole.student = { ...(whole.student as object), sittings: l.sittings };
      expect(l.failed, name).toBe(false);
    }
    writeFileSync(
      `${out}/${name}${later ? ".later" : ""}.json`,
      JSON.stringify(plain({ ctx, data: whole }), null, 1)
    );
    writeFileSync(
      `${out}/${name}${later ? ".later" : ""}.did.json`,
      JSON.stringify({ writes: [...stats.writes].sort(), said: said.sort() }, null, 1)
    );
    // how it was asked may well differ: for a reader, not compared
    writeFileSync(
      `${out}/${name}${later ? ".later" : ""}.notes`,
      JSON.stringify({ calls, asked }, null, 1)
    );
  }
  error.mockRestore();
}

beforeAll(() => {
  mkdirSync(out, { recursive: true });
  vi.useFakeTimers({ toFake: ["Date"], now });
});

it.each(who)("the local database's %s", async (clerkId) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!/^http:\/\/127\.0\.0\.1:/.test(url)) throw new Error("only a database on this computer");
  const stats = statsOf();
  state.client = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: async (input, init) => {
        stats.calls++;
        const method = init?.method ?? "GET";
        const at = new URL(String(input));
        stats.asked.push(`${at.pathname.split("/").at(-1)} ${at.searchParams.get("select") ?? ""}`);
        const reads = method === "GET" || method === "HEAD";
        if (reads || at.pathname.endsWith("/rpc/catalog_pool_rows")) return fetch(input, init);
        // stopped: the other sessions share this database
        stats.writes.push(`${method} ${at.pathname} ${String(init?.body ?? "")}`);
        const body = init?.body ? JSON.parse(String(init.body)) : [];
        const one = new Headers(init?.headers).get("accept")?.includes("pgrst.object");
        return new Response(JSON.stringify(one ? body : [body].flat()), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    },
  });
  await dump(clerkId, clerkId, true, stats);
  await dump(`${clerkId}.viewed`, clerkId, false, stats);
});

const PLANS = ["pro", "free", "practice", "cohort", "private-10"] as const;
const SHAPES = PLANS.flatMap((plan) =>
  [
    { tag: "busy", days: 60 },
    { tag: "unplanned", days: 60, planned: false },
    { tag: "owed", days: 60, owed: true },
    { tag: "long", days: 200 },
    { tag: "new", days: 0 },
  ].map(({ tag, ...rest }) => ({ name: `memory-${plan}-${tag}`, plan, ...rest }))
);
/** One made-up student, as they see it themselves and as an admin or a parent does. */
async function inMemory(name: string, tables: () => ReturnType<typeof memoryStudent>) {
  for (const own of [true, false]) {
    const db = memorySupabase(tables(), { latencyMs: 1, slots: 6 });
    state.client = db.client;
    await dump(own ? name : `${name}.viewed`, "user_invented_busy", own, {
      get calls() {
        return db.stats.requests;
      },
      get asked() {
        return db.stats.trace.map((t) => t.table);
      },
      get writes() {
        return db.stats.writes.map((w) => `${w.to} ${JSON.stringify(plain(w.what))}`);
      },
      reset: db.reset,
    });
  }
}
it.each(SHAPES)("$name", ({ name, ...shape }) =>
  inMemory(name, () => memoryStudent({ nowMs: now, ...shape }))
);
it.each(["cohort", "school"] as const)("taught, %s", (by) =>
  inMemory(`memory-taught-${by}`, () => taughtStudent(by, now))
);
