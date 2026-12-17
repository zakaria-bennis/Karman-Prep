import { describe, expect, it } from "vitest";
import { formItemsFrom } from "./form-items";
import type { FormItemRow } from "./rebuild";

// Invented ids only. A sitting serves each module in its stored position order: the build sets that
// order to the real SAT's (Reading and Writing block by block, Math easiest to hardest), so the order
// the database sends rows in must never change it.

const id = (section: string, part: string, position: number) =>
  `00000000-0000-4000-8000-${section === "reading" ? 1 : 2}${["module1", "easier", "harder"].indexOf(part)}${String(position).padStart(10, "0")}`;

function form(): FormItemRow[] {
  const rows: FormItemRow[] = [];
  for (const section of ["reading", "math"] as const)
    for (const part of ["module1", "easier", "harder"] as const)
      for (let position = 0; position < (section === "reading" ? 27 : 22); position++)
        rows.push({
          form: 1,
          section,
          module: part,
          position,
          question_id: id(section, part, position),
          trial: position === 7 || position === 15,
        });
  return rows;
}

/** A fixed shuffle, so the test is the same every run. */
function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  let seed = 7;
  for (let i = out.length - 1; i > 0; i--) {
    seed = (seed * 48271) % 2147483647;
    const j = seed % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

describe("a stored exam's modules", () => {
  it("come in stored position order, whatever order the rows arrive in", () => {
    const inOrder = formItemsFrom(form());
    const mixed = formItemsFrom(shuffled(form()));
    expect(mixed).toEqual(inOrder);
    for (const section of ["reading", "math"] as const)
      for (const part of ["module1", "easier", "harder"] as const) {
        const size = section === "reading" ? 27 : 22;
        expect(mixed[section][part].questionIds).toEqual(
          Array.from({ length: size }, (_, position) => id(section, part, position))
        );
        expect(mixed[section][part].trialIds).toEqual([
          id(section, part, 7),
          id(section, part, 15),
        ]);
      }
  });

  it("keeps each module's questions in their own module", () => {
    const items = formItemsFrom(shuffled(form()));
    expect(items.reading.module1.questionIds).toHaveLength(27);
    expect(items.reading.harder.questionIds).toHaveLength(27);
    expect(items.math.easier.questionIds).toHaveLength(22);
    expect(new Set(Object.values(items.math).flatMap((m) => m.questionIds)).size).toBe(66);
  });

  it("is empty for an exam with no rows", () => {
    expect(formItemsFrom([]).reading.module1).toEqual({ questionIds: [], trialIds: [] });
  });
});
