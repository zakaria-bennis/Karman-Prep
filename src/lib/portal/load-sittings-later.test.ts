// The past sittings follow the page as a promise that never rejects: with nobody waiting for it yet, a
// rejection would break the page. Neither reading them nor drawing them may let one out. Invented student.
import { expect, it, vi } from "vitest";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";

const now = vi.hoisted(() => Date.now());
const read = vi.hoisted(() => ({ sittings: vi.fn() }));
const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("./mistakes", async (real) => ({
  ...(await real<typeof import("./mistakes")>()),
  readSittings: read.sittings,
}));

import { studentContextFor } from "@/lib/student/context";
import { loadPortalData } from "./load";

it.each([
  ["the read fails", () => Promise.reject(new Error("down"))],
  [
    "one of them cannot be drawn",
    () =>
      Promise.resolve(() => {
        throw new Error("a sitting with no day");
      }),
  ],
])("says they did not load when %s", async (_, answer) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  db.client = memorySupabase(memoryStudent({ nowMs: now })).client;
  read.sittings.mockImplementation(answer);
  const ctx = (await studentContextFor(MADE_UP.clerkId))!;
  const data = await loadPortalData(ctx, undefined, { sittings: "later" });
  await expect(data.sittingsLater).resolves.toEqual({ sittings: [], failed: true });
});
