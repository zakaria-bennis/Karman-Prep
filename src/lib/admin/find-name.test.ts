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

it("keeps a long search short enough to be asked, and still finds by it", () => {
  const size = (q: string) =>
    nameWords(q).reduce((n, w) => n + encodeURIComponent(nameFilter(w)).length, 0);
  const school = "Crowded High School of Science Technology Engineering and Performing Arts";
  for (const q of ["one two three four five six seven eight nine ten", school, "e".repeat(80)])
    expect(size(q)).toBeLessThan(5100);
  for (const w of nameWords(school)) expect(finds(w, school)).toBe(true);
  expect(nameWords("maria del carmen")).toEqual(["maria", "del", "carmen"]);
});
