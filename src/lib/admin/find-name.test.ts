import { expect, it } from "vitest";
import { foldName, nameFilter, nameWords } from "./find-name";

const finds = (typed: string, saved: string) => {
  const pattern = /last_name\.imatch\."(.*?)",email/.exec(nameFilter(typed))![1];
  return new RegExp(pattern, "iu").test(saved);
};

it.each([
  ["bjorn", "Björn"],
  ["Björn", "bjorn"],
  ["jose", "José"],
  ["zoe", "Zoë"],
  ["O\u2019Brien", "O'Brien"],
  ["o'brien", "O\u2019Brien"],
  ["obrien", "O'Brien"],
  ["smith-jones", "Smith-Jones"],
  ["dev.seed+1@k", "dev.seed+1@karman.local"],
])("%s finds %s", (typed, saved) => {
  expect(foldName(saved)).toContain(foldName(typed));
  expect(finds(typed, saved)).toBe(true);
});

it("takes nothing typed as a pattern or as a filter of its own", () => {
  expect(finds(".*", "Anna")).toBe(false);
  expect(finds("a|b", "Anna")).toBe(false);
  for (const odd of ['a"b', "a\\b", "^", "]", "[", "(", ",id.gt.0"])
    expect(() => finds(odd, "Anna")).not.toThrow();
  expect(nameFilter('a"b')).not.toContain('a"b');
  expect(nameWords("  Ada   O\u2019Neil ")).toEqual(["ada", "oneil"]);
});
