// Fireflies' transcript for a session: the one that started in its time, unless another session could claim it.
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { firefliesNear } from "./fireflies";

const at = (clock: string) => Date.parse(`2026-12-15T${clock}:00Z`);
const four = { start: "2026-12-15T16:00:00Z", end: "2026-12-15T17:00:00Z" };
const heard = (...clocks: string[]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        data: {
          transcripts: clocks.map((c) => ({
            id: c,
            date: at(c),
            sentences: [{ speaker_name: "Ana", text: `Said at ${c}.` }],
          })),
        },
      })
    )
  );
afterEach(() => void vi.unstubAllGlobals());

it("takes the one nearest the session's start, inside its time", async () => {
  heard("16:20", "15:58", "15:30", "16:50");
  expect(await firefliesNear("key", four, [])).toBe("Ana: Said at 15:58.");
  heard("15:30", "16:50");
  expect(await firefliesNear("key", four, [])).toBeNull();
});

it("takes none that another session is nearer to, or as near", async () => {
  heard("16:40");
  expect(await firefliesNear("key", four, [at("17:00")])).toBeNull();
  heard("16:02");
  expect(await firefliesNear("key", four, [at("16:00")])).toBeNull();
  expect(await firefliesNear("key", four, [at("17:00")])).toBe("Ana: Said at 16:02.");
});
