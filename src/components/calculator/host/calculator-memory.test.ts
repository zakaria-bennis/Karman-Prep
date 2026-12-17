// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import { forgetSavedCalculator, hasSavedCalculator } from "@/lib/quiz/saved-calculator";
import { SAVED_KEY, Shelf, savedIdOf, savedShelf } from "./calculator-memory";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  savedShelf.refresh();
});

it("a shelf keeps the newest up to its limit, oldest first out, and survives a new page", () => {
  const shelf = new Shelf(() => sessionStorage, "t", 2);
  shelf.set("a", 1);
  shelf.set("b", 2);
  shelf.set("a", 3); // used again: now the newest
  shelf.set("c", 4);
  expect([shelf.get("a"), shelf.get("b"), shelf.get("c")]).toEqual([3, undefined, 4]);
  const again = new Shelf(() => sessionStorage, "t", 2); // a reload
  expect(again.get("a")).toBe(3);
  again.delete("a");
  expect(new Shelf(() => sessionStorage, "t", 2).has("a")).toBe(false);
});

it("a shelf works with storage off, with a full browser, and with a value that is not its own", () => {
  const off = new Shelf(
    () => {
      throw new Error("blocked");
    },
    "t",
    5
  );
  off.set("a", 1);
  expect(off.get("a")).toBe(1); // memory for the page
  const full = {
    getItem: () => null,
    setItem: () => {
      throw new Error("quota");
    },
  } as unknown as Storage;
  const tight = new Shelf(() => full, "t", 10);
  for (const key of ["a", "b", "c", "d"]) tight.set(key, "x".repeat(20));
  let stored = "";
  full.setItem = (_: string, value: string) => {
    if (value.length > 100) throw new Error("quota");
    stored = value;
  };
  tight.set("e", "x".repeat(20));
  expect(tight.has("a")).toBe(true); // the page still has all five
  expect(stored).toContain('"e"'); // the newer half was stored
  expect(stored).not.toContain('"a"');
  sessionStorage.setItem("t", '{"not":"ours"}');
  expect(new Shelf(() => sessionStorage, "t", 5).get("a")).toBeUndefined();
});

it("a page outside the calculator can ask for a bookmark's calculator and drop it", () => {
  expect(hasSavedCalculator("q1")).toBe(false);
  savedShelf.set("q1", { expressions: [] });
  savedShelf.set("q2", { expressions: [] });
  expect(hasSavedCalculator("q1")).toBe(true);
  forgetSavedCalculator("q1");
  expect(hasSavedCalculator("q1")).toBe(false);
  expect(localStorage.getItem(SAVED_KEY)).toContain("q2");
  savedShelf.refresh();
  expect(savedShelf.has("q1")).toBe(false);
});

it("the bookmark's shelf is keyed by the question id: the text after the key's last colon", () => {
  expect(savedIdOf("run-7:q3")).toBe("q3");
  expect(savedIdOf("sitting:module-2:q3")).toBe("q3");
  expect(savedIdOf("q3")).toBe("q3");
});
