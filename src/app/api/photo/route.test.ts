import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  opened: vi.fn(async (_: string) => ({ state: "open" })),
  photo: vi.fn(async (..._: unknown[]) => ({ state: "done" })),
  allowed: true,
}));
vi.mock("@/lib/quiz/check-work/by-phone", () => ({
  PHOTO_BYTES: 1_000,
  phoneOpened: h.opened,
  photoFrom: h.photo,
}));
vi.mock("@/lib/security/rate-limit", () => ({
  clientIp: () => "1",
  withinLimit: async () => h.allowed,
}));
import { GET, POST } from "./route";

const post = (body: Uint8Array) =>
  POST(
    new Request("https://karmanprep.com/api/photo", {
      method: "POST",
      headers: { "x-photo-code": "abc" },
      body: body as BodyInit,
    })
  );
const jpeg = (size: number) => {
  const b = new Uint8Array(size);
  b.set([0xff, 0xd8]);
  return b;
};
beforeEach(() => {
  h.allowed = true;
  h.photo.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("takes a small JPEG with its code, and nothing else", async () => {
  expect(await (await post(jpeg(500))).json()).toEqual({ state: "done" });
  expect(h.photo.mock.calls[0][0]).toBe("abc");
  expect((await post(jpeg(1_001))).status).toBe(400);
  expect((await post(new Uint8Array([0x89, 0x50]))).status).toBe(400);
  h.allowed = false;
  expect((await post(jpeg(500))).status).toBe(429);
  expect(h.photo).toHaveBeenCalledOnce();
});

it("answers in words the phone knows when something breaks, and is never kept in a cache", async () => {
  h.photo.mockRejectedValueOnce(new Error("4x=16"));
  const res = await post(jpeg(500));
  expect([res.status, await res.json()]).toEqual([500, { state: "again" }]);
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("4x=16");
  const get = await GET(new Request("https://karmanprep.com/api/photo"));
  expect(get.headers.get("cache-control")).toContain("no-store");
});
