import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  asked: [] as unknown[][],
  error: null as null | { message: string },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const q: Record<string, unknown> = {};
    for (const f of ["from", "update", "eq", "is"])
      q[f] = (...a: unknown[]) => (m.asked.push([f, ...a]), q);
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: m.error }).then(ok);
    return q;
  },
}));
import { keepPhone } from "./keep-phone";

beforeEach(() => {
  m.asked = [];
  m.error = null;
});

it("keeps the typed number, and a wallet's only where there is none", async () => {
  await keepPhone("c_one", "(512) 555-0142", true);
  expect(m.asked).toEqual([
    ["from", "users"],
    ["update", { phone: "+15125550142" }],
    ["eq", "clerk_id", "c_one"],
  ]);
  await keepPhone("c_one", "+15125550199");
  expect(m.asked.at(-1)).toEqual(["is", "phone", null]);
});

it("keeps nothing that is not a number, and never stops a payment", async () => {
  await keepPhone("c_one", "12", true);
  await keepPhone(undefined, "5125550142", true);
  expect(m.asked).toEqual([]);
  m.error = { message: "down" };
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(keepPhone("c_one", "5125550142", true)).resolves.toBeUndefined();
  expect(said).toHaveBeenCalled();
});
