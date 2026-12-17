// The roster for 60 students, timed on the runner's local database (worker S, 2026-12-17). Copied
// into the app checkout by feature-shots.yml and run there with the react-server condition, so
// "server-only" loads. First the nightly job's check is run for each student, which saves their
// result (and is timed too); then the roster's read of the saved results is timed, as the roster
// does it now. For the "before", the old way: the full check for each student, one after another.
// With DELAY_MS set, every database request first waits that long, to stand in for the trip from
// a Worker to the database; that run is a stand-in, not a measurement of production.
type Saved = typeof import("./src/lib/integrity/saved");
type Load = typeof import("./src/lib/integrity/load");
const savedMod = (await import("./src/lib/integrity/saved")) as Saved & { default?: Saved };
const loadMod = (await import("./src/lib/integrity/load")) as Load & { default?: Load };
const { refresh, rosterFlags } = savedMod.refresh ? savedMod : savedMod.default!;
const { check, db } = loadMod.check ? loadMod : loadMod.default!;

const delay = Number(process.env.DELAY_MS ?? 0);
if (delay > 0) {
  const real = globalThis.fetch;
  globalThis.fetch = async (...args: Parameters<typeof fetch>) => {
    await new Promise((r) => setTimeout(r, delay));
    return real(...args);
  };
}
const ids = Array.from(
  { length: 60 },
  (_, i) => `synthetic_timing_${String(i + 1).padStart(2, "0")}`
);
const viewer = { userId: "00000000-0000-4000-8000-000000000000", admin: false };
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
async function time(name: string, n: number, f: () => Promise<unknown>) {
  const ms: number[] = [];
  for (let k = 0; k < n; k++) {
    const t = performance.now();
    await f();
    ms.push(performance.now() - t);
  }
  console.log(
    `TIMING delay=${delay}ms ${name}: median ${Math.round(median(ms))} ms (runs ${ms.map(Math.round).join(", ")})`
  );
}
const d = db();
const now = Date.now();
await time("before: full check, one after another", 1, async () => {
  for (const id of ids) await check(d, id, { classmates: false, card: false, nowMs: now });
});
await time("nightly job's check and save, 60 students", 1, async () => {
  for (const id of ids)
    if ((await refresh(d, id, now)) === null) throw new Error("no result for " + id);
});
await time("after: roster reads saved results", 9, () => rosterFlags(ids, viewer, now));
const marked = await rosterFlags(ids, viewer, now);
const { count } = await d
  .from("integrity_results")
  .select("student_id", { count: "exact", head: true });
console.log(`TIMING delay=${delay}ms saved rows ${count}, marked ${marked.length}`);
process.exit(0);
