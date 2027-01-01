// A read asked again while a page is drawn must really go out: Next answers a second GET from the first one unless it
// has a signal of its own. An exam that had just been ended still "ran" on the student's page (found 2027-01-01), and a
// read tried twice after a dropped connection failed twice at once.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const signals: boolean[] = [];
let fails = 0;
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://db.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "key");
  vi.resetModules();
  signals.length = 0;
  fails = 0;
  vi.stubGlobal("fetch", async (_: unknown, init?: RequestInit) => {
    signals.push(!!init?.signal);
    if (fails-- > 0) return new Response('{"message":"down"}', { status: 500 });
    return new Response("[]", { headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const read = async () => {
  const { createAdminClient } = await import("@/lib/supabase/server");
  const { data, error } = await createAdminClient().from("users").select("id");
  if (error) throw error;
  return data;
};

it("only a fresh read has a signal of its own", async () => {
  const { fresh } = await import("./fresh");
  await read();
  await fresh(read);
  await read();
  expect(signals).toEqual([false, true, false]);
});

it("the second try of a failed read goes out", async () => {
  const { twice } = await import("./twice");
  fails = 1;
  expect(await twice(read, 0)).toEqual([]);
  expect(signals).toEqual([false, true]);
});
