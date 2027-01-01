// The rule CI's Cloudflare build fails on when two style files change places and a look flips (scripts/build/check-style-order.mjs).
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  address,
  flipped,
  kept,
  rulesOf,
  stylesInOrder,
} from "../../../scripts/build/check-style-order.mjs";
import record from "../../../scripts/build/style-order.json";

const sheet = rulesOf(".aaaaaa_glass{padding:12px}");
const list = rulesOf(".bbbbbb_list{color:red;padding:2px 8px}");
const was = {
  pages: ["/school"],
  files: {},
  ties: [{ wins: ".bbbbbb_list", loses: ".aaaaaa_glass", props: ["padding-top"] }],
};

it("the same winner passes, wherever the files are cut", () => {
  expect(flipped({ "/school": [sheet, list] }, was)).toEqual([]);
  expect(flipped({ "/school": [[...sheet, ...list]] }, was)).toEqual([]);
});

it("the same two files the other way round fail, by page and by property", () => {
  const found = flipped({ "/school": [list, sheet] }, was);
  expect(found).toMatchObject([{ prop: "padding-top", on: ["/school"] }]);
});

it("a winner made stronger in its own file passes in any order", () => {
  const strong = rulesOf(".bbbbbb_list.bbbbbb_list{padding:2px 8px}");
  expect(flipped({ "/school": [strong, sheet] }, was)).toEqual([]);
});

it("a rule marked important does not depend on the order", () => {
  const always = rulesOf(".bbbbbb_list{padding:2px 8px!important}");
  expect(flipped({ "/school": [always, sheet] }, was)).toEqual([]);
});

it("a page where the other one wins today keeps its own look", () => {
  const pages = { "/a": [sheet, list], "/b": [sheet, list], "/c": [list, sheet] };
  const now = kept(pages, was);
  expect(now.ties[0]).toMatchObject({ wins: ".bbbbbb_list", not: ["/c"] });
  expect(flipped(pages, now)).toEqual([]);
  expect(flipped({ ...pages, "/c": [sheet, list] }, now)).toHaveLength(1);
});

it("a portal's own rule is only looked at on that portal's pages", () => {
  const pages = { "/school": [sheet, list], "/learn": [list, sheet] };
  const ties = [{ ...was.ties[0], only: ["school"] }];
  expect(flipped(pages, { ...was, pages: ["/school", "/learn"], ties })).toEqual([]);
});

it("the files are read in the browser's order, the root's first, not by name", () => {
  const files = (...names: string[]) => names.map((path) => ({ path: `static/chunks/${path}` }));
  const css = {
    "[project]/src/app/school/page": files("z.css", "b.css", "a.css"),
    "[project]/src/app/layout": files("z.css"),
    "[project]/src/app/not-found": files("q.css"),
  };
  const manifest = `globalThis.__RSC_MANIFEST=${JSON.stringify({ "/school/page": { entryCSSFiles: css } })}`;
  expect(stylesInOrder(manifest, "/school/page")).toEqual(
    ["z.css", "b.css", "a.css"].map((name) => `static/chunks/${name}`)
  );
});

it("a rule is found again however the build writes its spaces", () => {
  expect(address("(max-width: 959px)", ".a > b")).toBe(address("(max-width:959px)", ".a>b"));
});

it("the kept pairs are of today, and each is kept once", () => {
  expect(record.ties.length).toBeGreaterThan(100);
  expect(record.pages).toContain("/school");
  const pairs = record.ties.map((tie) => [tie.wins, tie.loses].sort().join(" || "));
  expect(new Set(pairs).size).toBe(pairs.length);
});

// These lost to a rule of another file as soon as the order changed (January 1), so they stand on their own now.
it.each([
  ["school", ".frame.frame .onSky {"],
  ["school", ".frame.frame .gear {"],
  ["school", ".frame .gear svg {"],
  ["school", ".frame label input {"],
  ["boardPage", ".frame.frame .exit {"],
  ["practice", ".start.start {"],
])("%s: %s wins in any order", (file, rule) => {
  expect(readFileSync(`src/app/school/_portal/${file}.module.css`, "utf8")).toContain(rule);
});

it("the staff's inputs take the page's lettering in any order", () => {
  const css = readFileSync("src/app/admin/_portal/admin.module.css", "utf8");
  expect(css).toContain(".admin label input {");
});
