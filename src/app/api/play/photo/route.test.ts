import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  student: vi.fn(async (): Promise<string | null> => "me"),
  open: vi.fn(async (..._: unknown[]): Promise<unknown> => ({ id: "1", code: "abc" })),
  look: vi.fn(async (..._: unknown[]): Promise<unknown> => ({ state: "open" })),
  allowed: true,
}));
vi.mock("@/lib/play/server/student-id", () => ({ studentId: h.student }));
vi.mock("@/lib/quiz/check-work/by-phone", async () => {
  const { z } = await import("zod");
  return { openCode: h.open, lookAt: h.look, phoneInput: z.object({ q: z.string() }) };
});
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => h.allowed }));
import { GET, POST } from "./route";

const AT = "https://karmanprep.com/api/play/photo";
const ID = "0b6f9d5e-3a52-4c57-9c0d-0a4c5c1f7d11";
const open = (body = '{"q":"1"}') => POST(new Request(AT, { method: "POST", body }));
const look = (id: string) => GET(new Request(`${AT}?id=${id}`));

beforeEach(() => {
  h.allowed = true;
  h.open.mockClear();
  h.look.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("opens a code and looks at it for the signed-in student only", async () => {
  expect(await (await open()).json()).toEqual({ id: "1", code: "abc" });
  expect(h.open).toHaveBeenCalledWith("me", { q: "1" });
  expect(await (await look(ID)).json()).toEqual({ state: "open" });
  expect(h.look).toHaveBeenCalledWith("me", ID);
  h.student.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
  expect([(await open()).status, (await look(ID)).status]).toEqual([403, 403]);
  expect(h.open).toHaveBeenCalledOnce();
  expect(h.look).toHaveBeenCalledOnce();
});

it("refuses what is not a question or a code, too many, and a part that is switched off", async () => {
  expect([(await open("{}")).status, (await look("7")).status]).toEqual([400, 400]);
  h.allowed = false;
  expect((await open()).status).toBe(429);
  h.allowed = true;
  h.open.mockResolvedValueOnce(null);
  expect((await open()).status).toBe(403);
});

it("names an error without what the student wrote", async () => {
  h.look.mockRejectedValueOnce(new Error("4x=16"));
  expect((await look(ID)).status).toBe(500);
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("4x=16");
});
