import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { chatMediaPath } from "./media";
import { isOwnPicture, pictureFolder } from "./own-picture";

it("a picture is the sender's own only in their own folder", () => {
  expect(isOwnPicture(`${pictureFolder("user_1")}/a.jpg`, "user_1")).toBe(true);
  expect(isOwnPicture(`${pictureFolder("user_12")}/a.jpg`, "user_1")).toBe(false);
  // an older picture
  expect(isOwnPicture("user_1/a.jpg", "user_1")).toBe(true);
  expect(isOwnPicture("user_12/a.jpg", "user_1")).toBe(false);
});

it("names its folder the same way each time, as a path the chat keeps", () => {
  const folder = pictureFolder("user_1");
  expect(pictureFolder("user_1")).toBe(folder);
  expect(folder).not.toContain("user_1");
  expect(chatMediaPath(`${folder}/a.jpg`)).toBe(`${folder}/a.jpg`);
});
