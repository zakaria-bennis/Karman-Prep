// @vitest-environment jsdom
// What an error report from a visitor's browser may say, and which errors are reported at all.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { reportsGo, worthTelling } from "./browser-errors";
import { AREAS, LEFT_OUT, cleanEvent, safePage, safeWords } from "./browser-errors-clean";

const PAGE = {
  path: "/join/student/ava-secret?email=ava@example.com",
  origin: "https://karmanprep.com",
  browser: "Safari",
  build: "b1",
};
const ours = "https://karmanprep.com/_next/static/chunks/a1.js?dpl=x";

describe("an error's words", () => {
  it.each([
    [
      "Cannot read properties of undefined (reading 'Ava Smith')",
      "Cannot read properties of undefined",
    ],
    [
      "undefined is not an object (evaluating 'a.b.c')",
      "undefined is not an object (evaluating 'a.b.c')",
    ],
    ["t.map is not a function", "t.map is not a function"],
    [
      "Minified React error #418; visit https://react.dev/errors/418?args[]=Ava",
      "React error #418",
    ],
    ["Error: unsupported", "Error: unsupported"],
  ])("keeps the browser's own sentence: %s", (said, sent) => expect(safeWords(said)).toBe(sent));

  it.each([
    `Unexpected token 'H', "Hi, I am Ava" is not valid JSON`,
    "no account for ava@example.com",
    "answer B is wrong",
    "Ava is not a function of yours",
    "undefined is not an object (evaluating 'x[\"Ava Smith\"]')",
    "",
  ])("leaves out anything else: %s", (said) => expect(safeWords(said)).toBe(LEFT_OUT));
});

describe("the page", () => {
  it.each([
    ["/", "/"],
    ["/pricing?x=1", "/pricing"],
    ["/learn/practice/m-scatterplots", "/learn/practice/m-scatterplots"],
    ["/learn/set/words", "/learn/set/words"],
    ["/join/student/abcdef", "/join/[…]"],
    ["/studio/join/abcdef", "/studio/join/[…]"],
    ["/school/classes/8f2c-11/practice", "/school/classes/[…]"],
    ["/admin/students/user_2abC", "/admin/students/[…]"],
    ["/ava-smith", "/[…]"],
  ])("%s is %s", (path, sent) => expect(safePage(path)).toBe(sent));

  it("knows the first part of every page", () => {
    const hasPage = (dir: string): boolean =>
      readdirSync(dir).some((name) => {
        const path = join(dir, name);
        return name === "page.tsx" || (statSync(path).isDirectory() && hasPage(path));
      });
    const tops = ["src/app", "src/app/(site)"].flatMap((dir) =>
      readdirSync(dir).filter(
        (name) =>
          /^[a-z-]+$/.test(name) &&
          existsSync(join(dir, name)) &&
          statSync(join(dir, name)).isDirectory() &&
          hasPage(join(dir, name))
      )
    );
    expect(tops.length).toBeGreaterThan(20);
    expect(tops.filter((name) => !AREAS.includes(name))).toEqual([]);
  });
});

it("sends nothing of a report but what is on the list", () => {
  const sent = cleanEvent(
    {
      type: undefined,
      message: "Ava",
      user: { email: "ava@example.com", ip_address: "1.2.3.4" },
      breadcrumbs: [{ message: "Ava pressed Send" }],
      extra: { answer: "Ava" },
      contexts: { chat: { text: "Ava" } },
      tags: { feature: "quiz.complete", student: "Ava", build: "Ava Smith" },
      request: { url: "https://karmanprep.com/x?name=Ava", headers: { Referer: "Ava" } },
      exception: {
        values: [
          {
            type: "Ava, hello",
            value: "Hi Ava",
            stacktrace: {
              frames: [
                {
                  filename: ours,
                  function: "send",
                  lineno: 1,
                  colno: 2,
                  vars: { name: "Ava" },
                  context_line: "Ava",
                },
                { filename: "https://karmanprep.com/join/student/ava-secret", function: "x" },
              ],
            },
          },
        ],
      },
    } as unknown as ErrorEvent,
    PAGE
  );
  expect(JSON.stringify(sent)).not.toMatch(/ava(?!script)|1\.2\.3\.4|example/i);
  expect(sent?.exception?.values?.[0].stacktrace?.frames).toEqual([
    {
      filename: "https://karmanprep.com/_next/static/chunks/a1.js",
      function: "send",
      lineno: 1,
      colno: 2,
      in_app: true,
    },
  ]);
  expect(sent?.tags).toEqual({ feature: "quiz.complete", site_build: "b1" });
  expect(sent?.transaction).toBe("/join/[…]");
});

it("drops a report with none of our own code in it (an add-on of the browser)", () => {
  const values = [
    {
      type: "Error",
      value: "x",
      stacktrace: { frames: [{ filename: "chrome-extension://a/b.js" }] },
    },
  ];
  expect(cleanEvent({ type: undefined, exception: { values } }, PAGE)).toBeNull();
});

it("tells only of faults of our own", () => {
  expect(worthTelling(new TypeError("t.map is not a function"))).toBe(true);
  expect(worthTelling(new TypeError("Failed to fetch"))).toBe(false);
  expect(worthTelling(new DOMException("stopped", "AbortError"))).toBe(false);
  expect(worthTelling(Object.assign(new Error("server"), { digest: "123" }))).toBe(false);
  expect(worthTelling(new Error("Failed to load chunk /_next/static/a.js"))).toBe(false);
  expect(worthTelling("words")).toBe(false);
});

it("a copy on a developer's computer never reports to the real list", () => {
  expect(reportsGo("https://k@o1.ingest.sentry.io/2", "karmanprep.com")).toBe(true);
  expect(reportsGo("https://k@o1.ingest.sentry.io/2", "127.0.0.1")).toBe(false);
  expect(reportsGo("http://k@127.0.0.1:4999/2", "127.0.0.1")).toBe(true);
  expect(reportsGo("", "localhost")).toBe(false);
});
