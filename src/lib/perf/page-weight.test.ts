// The rule CI's Cloudflare build fails on when a page gets heavier (scripts/build/check-page-weight.mjs).
import { expect, it } from "vitest";
import { heavier } from "../../../scripts/build/check-page-weight.mjs";
import kept from "../../../scripts/build/page-weight.json";

const was = { "/tutor": { js: 600, css: 100, fonts: 60 } };
const now = (more: object) => heavier({ "/tutor": { ...was["/tutor"], ...more } }, was);

it("a page that stays as it was, or gets lighter, passes", () => {
  expect(now({})).toEqual([]);
  expect(now({ js: 400, css: 20, fonts: 0 })).toEqual([]);
});

it("the same code cut into other files passes", () => {
  expect(now({ js: 617, css: 103, fonts: 61 })).toEqual([]);
});

it("more code, more styles or one more font fails, each by name", () => {
  expect(now({ js: 640 })).toEqual(["/tutor: js 640 KB, was 600 KB"]);
  expect(now({ css: 110 })).toEqual(["/tutor: css 110 KB, was 100 KB"]);
  expect(now({ fonts: 86 })).toEqual(["/tutor: fonts 86 KB, was 60 KB"]);
});

it("a page with no weight kept fails until it is written down", () => {
  expect(heavier({ "/new": { js: 1, css: 1, fonts: 1 } }, was)).toHaveLength(1);
});

it("the kept weights name the pages people open", () => {
  for (const page of [
    "/",
    "/pricing",
    "/dashboard/student",
    "/dashboard/parent",
    "/tutor",
    "/school",
    "/admin",
  ])
    expect(kept).toHaveProperty([page]);
});
