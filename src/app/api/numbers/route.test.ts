import { beforeEach, expect, it, vi } from "vitest";
const load = vi.hoisted(() => vi.fn(async (_back: number) => ({ week: { visits: 3 } })));
vi.mock("@/lib/analytics/week", () => ({ WEEKS_BACK: 11, loadWeeks: load }));
import { GET } from "./route";

const KEY = "synthetic-key-for-this-test-only-0123456789";
const ask = (key?: string, q = "") =>
  GET(
    new Request(`https://example.invalid/api/numbers${q}`, {
      headers: key ? { authorization: `Bearer ${key}` } : {},
    })
  );
beforeEach(() => void load.mockClear());

it("stays shut without its setting, without a key and with a wrong one", async () => {
  vi.stubEnv("NUMBERS_KEY", "");
  expect((await ask("")).status).toBe(404);
  vi.stubEnv("NUMBERS_KEY", "short");
  expect((await ask("short")).status).toBe(404);
  vi.stubEnv("NUMBERS_KEY", KEY);
  expect((await ask()).status).toBe(404);
  expect((await ask(`${KEY}x`)).status).toBe(404);
  expect(load).not.toHaveBeenCalled();
});

it("gives the week asked for, and this week for a wrong one", async () => {
  vi.stubEnv("NUMBERS_KEY", KEY);
  expect(await (await ask(KEY, "?week=2")).json()).toEqual({ week: { visits: 3 } });
  await ask(KEY, "?week=900");
  expect(load.mock.calls).toEqual([[2], [0]]);
});
