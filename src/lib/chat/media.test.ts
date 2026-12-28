import { describe, expect, it } from "vitest";
import { chatMediaPath, isOwnPicture, PICTURE_LINK_SECONDS, steadyLinks } from "./media";

const BASE = "https://abc123.supabase.co";
const SIGNED = `${BASE}/storage/v1/object/sign/chat-media`;

describe("chatMediaPath", () => {
  it("takes a path, or a signed link kept by an older message", () => {
    expect(chatMediaPath("user_1/a-b.jpg", BASE)).toBe("user_1/a-b.jpg");
    expect(chatMediaPath(`${SIGNED}/user_1/a-b.jpg?token=x`, BASE)).toBe("user_1/a-b.jpg");
  });

  it("refuses any other site, bucket or scheme", () => {
    for (const other of [
      "https://cdn.example.com/a.jpg",
      `${BASE}/storage/v1/object/sign/other-bucket/user_1/a.jpg`,
      `${BASE}/storage/v1/object/public/chat-media/user_1/a.jpg`,
      `${SIGNED.replace("https:", "http:")}/user_1/a.jpg`,
      "https://abc123.supabase.co.evil.com/storage/v1/object/sign/chat-media/user_1/a.jpg",
      "not a url",
    ])
      expect(chatMediaPath(other, BASE), other).toBeNull();
  });

  it("refuses a path that climbs out of its folder", () => {
    for (const odd of ["../a.jpg", "user_1/../user_2/a.jpg", "/user_1/a.jpg", "user_1", ""])
      expect(chatMediaPath(odd, BASE), odd).toBeNull();
    expect(chatMediaPath(`${SIGNED}/user_1/%2e%2e%2fuser_2/a.jpg`, BASE)).toBeNull();
  });

  it("refuses every link when the storage address is not configured", () => {
    expect(chatMediaPath(`${SIGNED}/user_1/a.jpg`, "")).toBeNull();
  });
});

it("a picture is the sender's own only in their own folder", () => {
  expect(isOwnPicture("user_1/a.jpg", "user_1")).toBe(true);
  expect(isOwnPicture("user_12/a.jpg", "user_1")).toBe(false);
});

it("a picture on the page keeps its link for half the link's life", () => {
  let now = 0;
  const steady = steadyLinks(() => now);
  const link = (token: string, name = "a") => `${SIGNED}/user_1/${name}.jpg?token=${token}`;
  expect(steady(link("1"))).toBe(link("1"));
  now = 5_000;
  expect(steady(link("2"))).toBe(link("1"));
  expect(steady(link("3", "b"))).toBe(link("3", "b"));
  now = (PICTURE_LINK_SECONDS / 2) * 1000 + 1;
  expect(steady(link("4"))).toBe(link("4"));
});
