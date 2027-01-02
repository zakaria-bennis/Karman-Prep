import { expect, it } from "vitest";
import { askFirst, linkBack } from "./link-back";

it("takes a class's and a tutor's link, and nothing else", () => {
  for (const ok of ["/join/class?code=MATH7", "/join/PRYA-K7M2"]) expect(linkBack(ok)).toBe(ok);
  for (const no of [
    undefined,
    "",
    "//evil.com",
    "/join//evil.com",
    "/join/../admin",
    "https://x.y/join/A",
  ])
    expect(linkBack(no)).toBeNull();
  expect(askFirst("/join/class")).toBe("/onboarding?link=%2Fjoin%2Fclass");
  expect(askFirst("/join/%20")).toBe("/onboarding");
});
