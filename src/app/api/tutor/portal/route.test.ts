// The tutor portal's data, read again behind the page: the same as the page's own, for a tutor only, and a read that
// fails says so, so that the page keeps what it has.
import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ caller: vi.fn(), load: vi.fn(), connections: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-portal/access", () => ({ tutorCaller: h.caller }));
vi.mock("@/lib/tutor-portal/load", () => ({ loadTutorData: h.load }));
vi.mock("@/lib/tutor-connections/server", () => ({ connectionsOf: h.connections }));

import { GET } from "./route";

beforeEach(() => {
  h.caller.mockResolvedValue({ kind: "affiliate" });
  h.load.mockResolvedValue({ now: "2027-01-01T10:00:00.000Z", seats: { active: true } });
  h.connections.mockResolvedValue([{ service: "zoom" }]);
});

it("gives the tutor their data, kept by nothing on the way", async () => {
  const r = await GET();
  expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(await r.json()).toMatchObject({ seats: { active: true }, connections: [{}] });
});

it("has nothing connected for a plan that has ended", async () => {
  h.load.mockResolvedValue({ seats: { active: false } });
  expect(await (await GET()).json()).toMatchObject({ connections: null });
});

it("reads nothing for anyone else, and says when it could not read", async () => {
  h.load.mockRejectedValue(new Error("down"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await GET()).status).toBe(503);
  h.load.mockClear();
  h.caller.mockResolvedValue(null);
  expect((await GET()).status).toBe(401);
  expect(h.load).not.toHaveBeenCalled();
});
