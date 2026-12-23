import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// A student's answers are read by the answer's own student_id (migration 20261223170000). Going through the
// quiz or exam instead makes the database read every student's answers: 3 to 4 seconds a page with 3,000 of
// them. This finds such a read before it ships.
it("no read of answers finds the student through the quiz or the exam", () => {
  const slow =
    /\.(eq|in|filter)\(\s*"(quiz_runs|exam_sittings|catalog_practice_sessions|quiz_attempts|run)\.student_id"/;
  const found = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    .filter((f) => slow.test(readFileSync(`src/${f}`, "utf8")));
  expect(found).toEqual([]);
});
