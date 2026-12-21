import { describe, expect, it } from "vitest";
import { uprightChoiceTable } from "./choice-table";

describe("uprightChoiceTable", () => {
  it("stands an x/y table stored on its side upright", () => {
    expect(
      uprightChoiceTable({ header_row: ["x", "1", "2", "3"], rows: [["y", "5", "7", "9"]] })
    ).toEqual({
      header_row: ["x", "y"],
      rows: [
        ["1", "5"],
        ["2", "7"],
        ["3", "9"],
      ],
    });
  });
  it("leaves an upright table as it is", () => {
    const t = {
      header_row: ["x", "y"],
      rows: [
        ["1", "5"],
        ["2", "7"],
        ["3", "9"],
      ],
    };
    expect(uprightChoiceTable(t)).toBe(t);
  });
});

describe("uprightChoiceTable without a heading row", () => {
  it("stands label rows upright", () => {
    expect(
      uprightChoiceTable({
        rows: [
          ["\\(x\\)", "−6", "0"],
          ["\\(f(x)\\)", "−13", "0"],
        ],
      })
    ).toEqual({
      header_row: ["\\(x\\)", "\\(f(x)\\)"],
      rows: [
        ["−6", "−13"],
        ["0", "0"],
      ],
    });
  });
  it("leaves a table whose rows start with numbers alone", () => {
    const t = {
      rows: [
        ["1", "2", "3"],
        ["4", "5", "6"],
      ],
    };
    expect(uprightChoiceTable(t)).toBe(t);
  });
});
