// next/font preloads a face on every page that could show it, so one import of a website face in code the
// portals share is 26 to 45 KB more before every portal, quiz and exam screen's first words.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));
import { fetchPlanFonts } from "./plan-fonts";

const HERE = [
  "src/app/dashboard",
  "src/app/tutor",
  "src/app/school",
  "src/app/admin",
  "src/app/learn",
  "src/components/plans",
  "src/components/learn",
  "src/components/quiz-flows",
  "src/components/portal",
  "src/components/portal-kit",
];
const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesIn(path);
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });

it("no portal, quiz or exam code imports a face the website preloads", () => {
  const files = HERE.flatMap(filesIn);
  expect(files.length).toBeGreaterThan(200);
  expect(
    files.filter((f) =>
      /from "@\/components\/site\/(display-font|home\/fonts)"/.test(readFileSync(f, "utf8"))
    )
  ).toEqual([]);
});

it("the plan cards' own faces are never preloaded", () => {
  const source = readFileSync("src/components/plans/plan-fonts.ts", "utf8");
  expect(source.match(/localFont\(\{/g)).toHaveLength(1);
  expect(source.match(/preload: false/g)).toHaveLength(1);
});

it("the headline face has one address, and only the website's frame asks for it early", () => {
  const all = ["src/app", "src/components", "src/lib"].flatMap(filesIn);
  const naming = (what: RegExp) => all.filter((f) => what.test(readFileSync(f, "utf8")));
  // next/font would give it a second address, or ask for it ahead of every portal screen's first words
  expect(naming(/localFont\(\{[^}]*young-serif/)).toEqual([]);
  expect(naming(/askYoungSerif\(\);/)).toEqual(["src/components/site/SitePage.tsx"]);
});

it("fetching them ahead asks for both, and a failure is quiet", async () => {
  const load = vi.fn(() => Promise.reject(new Error("offline")));
  vi.stubGlobal("document", { fonts: { load } });
  fetchPlanFonts();
  await Promise.resolve();
  expect(load).toHaveBeenCalledTimes(2);
  vi.unstubAllGlobals();
});
