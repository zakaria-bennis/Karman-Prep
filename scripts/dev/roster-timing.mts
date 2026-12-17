// The roster's check for 60 students, timed on the runner's local database (worker S, 2026-12-17).
// Copied into the app checkout by feature-shots.yml and run there with the react-server condition, so
// "server-only" loads. It calls the check itself, as the roster does, without the sign-in around
// it: one after another (as the roster did) and a few at once (as it does now). With DELAY_MS set,
// every database request first waits that long, to stand in for the trip from a Worker to the
// database; that run is a stand-in, not a measurement of production. Invented students only.
// the app's code is CommonJS to tsx here, so its exports arrive on the default export
type Load = typeof import("./src/lib/integrity/load");
const mod = (await import("./src/lib/integrity/load")) as Load & { default?: Load };
const loadDishonesty = mod.loadDishonesty ?? mod.default!.loadDishonesty;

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
const one = (id: string) => loadDishonesty(id, { classmates: false, viewer });
async function inGroups(n: number) {
  const out: unknown[] = [];
  for (let i = 0; i < ids.length; i += n)
    out.push(...(await Promise.all(ids.slice(i, i + n).map(one))));
  return out;
}
async function time(name: string, f: () => Promise<unknown[]>) {
  const ms: number[] = [];
  let flagged = 0;
  for (let k = 0; k < 3; k++) {
    const t = performance.now();
    const r = await f();
    ms.push(performance.now() - t);
    flagged = r.filter(Boolean).length;
  }
  const sorted = [...ms].sort((a, b) => a - b);
  console.log(
    `TIMING delay=${delay}ms ${name}: median ${Math.round(sorted[1])} ms (runs ${ms.map(Math.round).join(", ")}), flagged ${flagged}`
  );
}
async function main() {
  await one(ids[0]);
  await time("one after another", () => inGroups(1));
  await time("4 at once", () => inGroups(4));
  await time("6 at once", () => inGroups(6));
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
