import { readdirSync } from "node:fs";
import { expect, it } from "vitest";

// The database takes each number once: a second file with the same one stops the update halfway. Two
// branches can each pick the same number, and only meet when they are joined.
it("every migration has its own number", () => {
  const numbers = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .map((f) => f.split("_")[0]);
  expect(numbers.filter((n, i) => numbers.indexOf(n) !== i)).toEqual([]);
});
