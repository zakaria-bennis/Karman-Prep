import { describe, expect, it } from "vitest";
import type { Task } from "./tasks";
import { linesOf, someOf } from "./urgent";

const of = (kind: Task["kind"], n: number) =>
  Array.from({ length: n }, (_, i) => ({ kind, id: `${kind} ${i}` }) as unknown as Task);

describe("the lines on Today", () => {
  it("keeps a busy day to a few lines, in order", () => {
    const lines = linesOf([...of("status", 8), ...of("flag", 11), ...of("homework", 1)]);
    expect(lines.map((l) => [l.id, l.tasks?.length])).toEqual([
      ["status 0", undefined],
      ["status 1", undefined],
      ["all status", 6],
      ["all flag", 11],
      ["homework 0", undefined],
    ]);
  });

  it("never puts one alone in a group, and never groups what is its own work", () => {
    const lines = linesOf([
      ...of("attend", 3),
      ...of("status", 3),
      ...of("flag", 1),
      ...of("homework", 1),
    ]);
    expect(lines).toHaveLength(8);
    expect(lines.every((l) => l.task)).toBe(true);
  });

  it("puts older classes without attendance on one line", () => {
    const lines = linesOf([...of("attend", 1), ...of("owed", 3), ...of("status", 1)]);
    expect(lines.map((l) => l.id)).toEqual(["attend 0", "all owed", "status 0"]);
  });

  it("loses none", () => {
    const tasks = [...of("chat", 5), ...of("flag", 2), ...of("status", 9), ...of("paused", 2)];
    const ids = linesOf(tasks).flatMap((l) => (l.task ? [l.task.id] : l.tasks.map((x) => x.id)));
    expect(ids.sort()).toEqual(tasks.map((x) => x.id).sort());
  });
});

it("names a few and counts the rest, each once", () => {
  const as = (...names: string[]) => names.map((name) => ({ id: name, name }));
  // the same Yuna twice is one person
  expect(someOf(as("Yuna", "Ruby", "Yuna", "Owen", "Finn", "Kofi"))).toBe(
    "Yuna, Ruby, Owen and 2 more"
  );
  expect(someOf(as("Yuna", "Ruby"))).toBe("Yuna and Ruby");
  expect(someOf(as("Yuna"))).toBe("Yuna");
  // forty students, ten first names: the line still adds up to forty
  const forty = Array.from({ length: 40 }, (_, i) => ({ id: `s${i}`, name: `Name${i % 10}` }));
  expect(someOf(forty)).toBe("Name0, Name1, Name2 and 37 more");
  expect(
    someOf([
      { id: "a", name: "Leo" },
      { id: "b", name: "Leo" },
    ])
  ).toBe("Leo and 1 more");
});
