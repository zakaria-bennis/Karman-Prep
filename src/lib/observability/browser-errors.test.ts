// @vitest-environment jsdom
// What an error report from a visitor's browser may say, and which errors are reported at all.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { defaultStackParser } from "@sentry/browser";
import { reportsGo, withPlace, worthTelling } from "./browser-errors";
import {
  LEFT_OUT,
  NO_ERROR,
  PARTS,
  placesOnly,
  reportOf,
  safePage,
  safeWords,
} from "./browser-errors-clean";

const PAGE = {
  path: "/join/student/ava-secret?email=ava@example.com",
  origin: "https://karmanprep.com",
  browser: "Safari",
  build: "b1",
  files: new Set(["/_next/static/chunks/0f5s0pmlqgdyf.js"]),
};
const ours = "https://karmanprep.com/_next/static/chunks/0f5s0pmlqgdyf.js?dpl=x";

describe("an error's words", () => {
  it.each([
    [
      "Cannot read properties of undefined (reading 'Ava Smith')",
      "Cannot read properties of undefined",
    ],
    ["undefined is not an object (evaluating 'a[\"Ava\"]')", "undefined is not an object"],
    ["t.map is not a function", "… is not a function"],
    ["AvaSmith is not defined", "… is not defined"],
    ["Can't find variable: Ava", "Can't find variable: …"],
    [
      "Minified React error #418; visit https://react.dev/errors/418?args[]=Ava",
      "React error #418",
    ],
    ["Ava: unsupported", "calculator: unsupported"],
  ])("keeps the browser's own sentence: %s", (said, sent) => expect(safeWords(said)).toBe(sent));

  it.each([839201, ["Ava"], { trim: () => "Ava" }, null, undefined])(
    "leaves out what is no sentence: %o",
    (said) => expect(safeWords(said)).toBe(LEFT_OUT)
  );

  it.each([
    `Unexpected token 'H', "Hi, I am Ava" is not valid JSON`,
    "no account for ava@example.com",
    "answer B is wrong",
    "Ava is not a function of yours",
    "",
  ])("leaves out anything else: %s", (said) => expect(safeWords(said)).toBe(LEFT_OUT));
});

describe("the page", () => {
  it.each([
    ["/", "/"],
    ["/pricing?x=1", "/pricing"],
    ["/learn/daily-ten", "/learn/daily-ten"],
    ["/learn/practice/m-scatterplots", "/learn/practice/[…]"],
    ["/learn/ava-smith", "/learn/[…]"],
    ["/program/ava", "/program/[…]"],
    ["/join/class", "/join/[…]"],
    ["/join/student/abcdef", "/join/[…]"],
    ["/studio/join/abcdef", "/studio/join/[…]"],
    ["/school/classes/8f2c-11/practice", "/school/classes/[…]"],
    ["/admin/students/user_2abC", "/admin/students/[…]"],
    ["/ava-smith", "/[…]"],
  ])("%s is %s", (path, sent) => expect(safePage(path)).toBe(sent));

  it("knows the fixed parts of every page's address, and no others", () => {
    const parts = new Set<string>();
    const walk = (dir: string, over: string[]) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (name === "page.tsx") over.forEach((part) => parts.add(part));
        else if (statSync(path).isDirectory() && name !== "dev")
          walk(path, /^[a-z-]+$/.test(name) ? [...over, name] : over);
      }
    };
    walk("src/app", []);
    expect(parts.size).toBeGreaterThan(60);
    expect([...PARTS].sort()).toEqual([...parts].sort());
  });
});

describe("the report", () => {
  const MAP = "2fbddf91-956c-1421-989f-7d77ed13ae06";
  const place = { filename: ours, lineno: 1, colno: 2 };
  const clean = { filename: ours.split("?")[0], function: "?", lineno: 1, colno: 2, in_app: true };

  it("holds nothing but what is on the list", () => {
    const sent = reportOf(
      {
        name: "AvaSmith",
        words: "Hi Ava",
        places: [
          { ...place, function: "AvaSmith.send", vars: { name: "Ava" }, context_line: "Ava" },
          { ...place, lineno: 839201 },
          { ...place, colno: 4155550137 },
          { ...place, filename: "https://karmanprep.com/_next/static/chunks/ava-smith-839.js" },
          {
            ...place,
            filename: "https://karmanprep.com/favicon.ico?u=/_next/static/chunks/ava.js",
          },
          { ...place, filename: "https://karmanprep.com/join/student/ava-secret" },
        ] as object[],
        labels: {
          feature: "quiz.complete",
          student: "Ava",
          questionId: "ava",
          ruleId: { toString: () => "TR-1" },
        },
        maps: [
          { code_file: ours, debug_id: "Ava" },
          { code_file: ours, debug_id: MAP, type: "Ava" },
        ],
      },
      PAGE
    );
    expect(JSON.stringify(sent)).not.toMatch(/ava(?!script)|839|4155550137|example/i);
    expect(sent?.exception.values[0]).toMatchObject({ type: "Error", value: LEFT_OUT });
    expect(sent?.exception.values[0].stacktrace.frames).toEqual([clean]);
    expect(sent?.tags).toEqual({ feature: "quiz.complete", site_build: "b1" });
    expect(sent?.transaction).toBe("/join/[…]");
    expect(sent?.debug_meta.images).toEqual([
      { type: "sourcemap", code_file: clean.filename, debug_id: MAP },
    ]);
  });

  it("is not made when none of our own code is in it (an add-on of the browser)", () =>
    expect(
      reportOf(
        {
          name: "Error",
          words: "x",
          places: [{ ...place, filename: "chrome-extension://a/b.js" }],
        },
        PAGE
      )
    ).toBeNull());

  it.each([
    ["Chrome", `TypeError: Ava\n    at send (${ours}:1:2)\n    at ${ours}:3:4`],
    ["Safari", `send@${ours}:1:2\n@${ours}:3:4`],
    ["Firefox", `send@${ours}:1:2\n@${ours}:3:4\n`],
  ])("finds the places as %s writes them", (_, stack) => {
    const places = defaultStackParser(placesOnly(stack, "Ava"));
    const sent = reportOf({ name: "TypeError", words: "Ava", places }, PAGE);
    expect(sent?.exception.values[0].stacktrace.frames).toEqual([
      { ...clean, lineno: 3, colno: 4 },
      clean,
    ]);
  });

  it("does not read an error's words as places", () => {
    const words = `x\n    at Ava (${ours}:839:415)`;
    expect(placesOnly(`TypeError: ${words}\n    at send (${ours}:1:2)`, words)).toBe(
      `Error\n    at send (${ours}:1:2)`
    );
    // Safari and Firefox put no words in front
    expect(placesOnly(`send@${ours}:1:2`, "send")).toBe(`send@${ours}:1:2`);
    expect(placesOnly(12, "x")).toBe("");
  });
});

/** An error that broke in one of our own files. */
const here = <E extends Error>(error: E) =>
  Object.defineProperty(error, "stack", { value: `Error\n    at send (${ours}:1:2)` });

it("tells only of faults of our own", () => {
  expect(worthTelling(here(new TypeError("t.map is not a function")))).toBe(true);
  expect(worthTelling(here(new TypeError("Failed to fetch")))).toBe(false);
  expect(worthTelling(here(new DOMException("stopped", "AbortError")))).toBe(false);
  expect(worthTelling(here(Object.assign(new Error("server"), { digest: "123" })))).toBe(false);
  expect(worthTelling(here(new Error("Failed to load chunk /_next/static/a.js")))).toBe(false);
  expect(worthTelling("words")).toBe(false);
  const addOn = new Error("x");
  addOn.stack = "Error: x\n    at a (chrome-extension://a/b.js:1:2)";
  expect(worthTelling(addOn)).toBe(false);
});

it("a thrown sentence or object is told with its place, and without what it says", () => {
  const at = { filename: ours, lineno: 3, colno: 4 };
  const told = withPlace({ error: "Ava Smith", ...at }) as Error;
  expect(worthTelling(told)).toBe(true);
  expect(told.name).toBe(NO_ERROR);
  expect(told.stack).toContain(`${ours}:3:4`);
  expect(`${told.message}${told.stack}`).not.toMatch(/ava smith/i);
  const real = new TypeError("x");
  expect(withPlace({ error: real, ...at })).toBe(real);
  expect(worthTelling(withPlace({ error: null, filename: "", lineno: 0, colno: 0 }))).toBe(false);
});

it("a copy on a developer's computer never reports to the real list", () => {
  expect(reportsGo("https://k@o1.ingest.sentry.io/2", "karmanprep.com")).toBe(true);
  expect(reportsGo("https://k@o1.ingest.sentry.io/2", "127.0.0.1")).toBe(false);
  expect(reportsGo("http://k@127.0.0.1:4999/2", "127.0.0.1")).toBe(true);
  expect(reportsGo("", "localhost")).toBe(false);
});
