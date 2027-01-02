// @vitest-environment jsdom
// Next goes on from the page that was asked for, also when that page sent the frame elsewhere or cannot be opened.
import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FLIP_PAGES } from "@/lib/page-studio/inventory";
import { noSample } from "./viewer";
import { usePlace } from "./usePlace";

const at = (title: string) => FLIP_PAGES.findIndex((p) => p.title === title);

it("goes past Sign in, which sends a signed-in person to another page", () => {
  const i = at("Sign in");
  expect(i).toBeGreaterThan(0);
  const { result } = renderHook(() => usePlace(FLIP_PAGES));
  act(() => result.current.asked(FLIP_PAGES[i].id));
  act(() => result.current.landed(FLIP_PAGES[0].id)); // the redirect, not a press of his
  expect(result.current.beside(1).id).toBe(FLIP_PAGES[i + 1].id);
  expect(result.current.beside(-1).id).toBe(FLIP_PAGES[i - 1].id);
});

it("goes on from the page he went to himself by a link in the frame", () => {
  const { result } = renderHook(() => usePlace(FLIP_PAGES));
  act(() => result.current.asked(FLIP_PAGES[3].id));
  act(() => result.current.touch());
  act(() => result.current.landed(FLIP_PAGES[9].id));
  expect(result.current.at).toBe(FLIP_PAGES[9].id);
  expect(result.current.beside(1).id).toBe(FLIP_PAGES[10].id);
  act(() => result.current.asked(FLIP_PAGES.at(-1)!.id));
  expect(result.current.beside(1).id).toBe(FLIP_PAGES[0].id);
});

it("is what both studio screens step by", () => {
  for (const f of ["Studio.tsx", "helper/HelperStudio.tsx"])
    expect(readFileSync(`${__dirname}/${f}`, "utf8")).toContain("go(beside(step))");
});

it("says so when a parent page has no sample parent to be shown as", () => {
  const parent = FLIP_PAGES.find((p) => p.as === "parent")!;
  expect(noSample(parent, { role: "parent", userId: null, name: null })).toBe(
    "No sample parent can be shown here, so this is your own account."
  );
  expect(noSample(parent, { role: "parent", userId: "u1", name: "Maya" })).toBeNull();
  expect(noSample(FLIP_PAGES[0], null)).toBeNull();
});
