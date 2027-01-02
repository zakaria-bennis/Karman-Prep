// The row an import names is the one a spreadsheet shows: a passage of several lines is one row, an empty row counts.
import { expect, it } from "vitest";
import { csvRows } from "./csv-parser";

const rows = (text: string) => csvRows(text).map((r) => r.row);

it("counts a question whose text has several lines as one row", () => {
  expect(rows('question_text,choice_a\n"One\ntwo\nthree",x\nNext,y')).toEqual([2, 3]);
  expect(rows('question_text,choice_a\r\n"One\r\ntwo",x\r\nNext,y\r\n')).toEqual([2, 3]);
});

it("counts an empty row, which is left out", () => {
  expect(rows("question_text,choice_a\nOne,x\n\nNext,y")).toEqual([2, 4]);
});
