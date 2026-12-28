import { beforeEach, expect, it, vi } from "vitest";

const sign = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({ storage: { from: () => ({ createSignedUrls: sign }) } }),
}));
import { mustOpen, openPictures, SLACK_LINK_SECONDS } from "./pictures";

const OLD =
  "https://abc123.supabase.co/storage/v1/object/sign/chat-media/user_1/old.jpg?token=gone";
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc123.supabase.co");
  sign.mockReset().mockImplementation(async (paths: string[]) => ({
    data: paths.map((path) =>
      path.includes("missing")
        ? { path, signedUrl: "", error: "Object not found" }
        : { path, signedUrl: `https://signed/${path}`, error: null }
    ),
    error: null,
  }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("signs a page of messages at once, an old message's link among them", async () => {
  const messages = [{ media_urls: ["user_1/a.jpg"] }, { media_urls: [OLD] }, { media_urls: null }];
  const open = await openPictures(messages);
  expect(sign).toHaveBeenCalledTimes(1);
  expect(messages.map((m) => open(m.media_urls))).toEqual([
    ["https://signed/user_1/a.jpg"],
    ["https://signed/user_1/old.jpg"],
    [],
  ]);
});

it("asks for nothing when no message has a picture", async () => {
  await openPictures([{ media_urls: [] }]);
  expect(sign).not.toHaveBeenCalled();
});

it("shows the words without the picture when it cannot be opened", async () => {
  const kept = ["user_1/missing.jpg", "user_1/a.jpg"];
  expect((await openPictures([{ media_urls: kept }]))(kept)).toEqual([
    "https://signed/user_1/a.jpg",
  ]);
  sign.mockResolvedValue({ data: null, error: new Error("down") });
  expect((await openPictures([{ media_urls: kept }]))(kept)).toEqual([]);
});

it("never checks or delivers a message with a picture it could not open", async () => {
  await expect(mustOpen(["user_1/a.jpg", "user_1/missing.jpg"])).rejects.toThrow("not be opened");
  await expect(mustOpen(["https://cdn.example.com/a.jpg"])).rejects.toThrow("not be opened");
  expect(await mustOpen(["user_1/a.jpg"], SLACK_LINK_SECONDS)).toEqual([
    "https://signed/user_1/a.jpg",
  ]);
  expect(sign).toHaveBeenLastCalledWith(["user_1/a.jpg"], SLACK_LINK_SECONDS);
});
