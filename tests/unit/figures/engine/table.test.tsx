// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import MathText from "@/components/learn/MathText";
import { ExplainedTable } from "@/components/learn/figures/explained-table";
import TableView from "@/components/learn/figures/TableView";
import { tableDataToSpecs, TableDataError } from "@/lib/figures/engine/from-table-data";
import { parseFigureSpec, type FigureSpec } from "@/lib/figures/engine/spec";
import {
  isNumericCell,
  layoutTable,
  plainWords,
  splitDecimal,
  textWidthEm,
  tightenUnits,
} from "@/lib/figures/engine/table";
import type { QuestionTableData } from "@/types/question-table";

/** The one table spec of legacy table data that is a single table. */
function oneTable(data: unknown): FigureSpec {
  const specs = tableDataToSpecs(data);
  expect(specs).toHaveLength(1);
  return specs[0];
}

const dir = path.resolve(__dirname, "../../../fixtures/tables");
type Fixture = {
  id: string;
  figure_table_data?: QuestionTableData;
  choice_table_data?: QuestionTableData;
};
const fixtures: Fixture[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));
const dataOf = (f: Fixture) => (f.figure_table_data ?? f.choice_table_data)!;
const fixture = (id: string) => {
  const found = fixtures.find((f) => f.id === id);
  if (!found) throw new Error(`missing fixture ${id}`);
  return dataOf(found);
};

/** Seigniorage of US coins: negative decimals under long headings, with a title. */
const COINS = "74e6c53a-8da4-4f0c-9236-0501763174e7";
/** Days of lake ice: eight columns, the widest live table. */
const LAKES = "02c3a10d-dc67-408c-9101-a015ec5878fd";
/** A table answer choice of fractions in math. */
const FRACTIONS = "ee2e493b-d558-43c6-b98a-e4ac276863be";
/** Subject by grade level: a merged "Grade level" heading over four columns. */
const GRADES = "368cec6c-7481-4044-8b13-2631235b6ba9";
/** Two separate frequency tables, stored joined side by side under two merged headings. */
const TWO_TABLES = "48122737-df2c-4c42-953b-94281484650c";

const twoWay: FigureSpec = {
  version: "figure-spec/1",
  type: "table",
  parts: [
    {
      kind: "table",
      id: "t1",
      header: ["", "Black", "Brown", "Total"],
      rows: [
        ["Male", "4", "6", "10"],
        ["Female", "5", "5", "10"],
      ],
      blankCorner: true,
    },
  ],
  labels: [],
  marks: [],
};

/** Body cells of column `c`, row by row. */
const column = (container: HTMLElement, c: number) =>
  Array.from(container.querySelectorAll("tbody tr")).map((tr) => tr.children[c] as HTMLElement);

describe("tables", () => {
  it("numbers align on the decimal point", () => {
    const spec = oneTable(fixture(COINS));
    const { container } = render(<TableView spec={spec} renderMath={false} />);
    const model = layoutTable(spec);
    for (const c of [1, 2, 3, 4]) {
      const cells = column(container, c);
      const ints = cells.map((td) => td.querySelector<HTMLElement>("[data-int]")!);
      const fracs = cells.map((td) => td.querySelector<HTMLElement>("[data-frac]")!);
      for (const td of cells) {
        expect(td.getAttribute("data-align")).toBe("decimal");
        expect(td.className).toContain("text-center");
      }
      // Every cell in the column draws the same two boxes: the integer part right-aligned
      // in one, the decimal point and fraction left-aligned in the other. The boxes are
      // wider than any cell's text, so the decimal point sits at the same x in every row.
      const intWidths = new Set(ints.map((s) => s.style.minWidth));
      const fracWidths = new Set(fracs.map((s) => s.style.minWidth));
      expect(intWidths.size).toBe(1);
      expect(fracWidths.size).toBe(1);
      for (const s of ints) expect(s.className).toContain("text-right");
      for (const s of fracs) expect(s.className).toContain("text-left");
      const layout = model.decimal[c]!;
      expect([...intWidths][0]).toBe(`${layout.intEm}em`);
      for (const [i, td] of cells.entries()) {
        expect(textWidthEm(ints[i].textContent!)).toBeLessThanOrEqual(layout.intEm);
        expect(textWidthEm(fracs[i].textContent!)).toBeLessThanOrEqual(layout.fracEm);
        expect(td.textContent).toBe(ints[i].textContent! + fracs[i].textContent!);
      }
    }
    // A minus sign, not a hyphen, and the fraction keeps its decimal point.
    const seigniorage = column(container, 3);
    expect(seigniorage[0].querySelector("[data-int]")!.textContent).toBe("−86");
    expect(seigniorage[0].querySelector("[data-frac]")!.textContent).toBe(".0");
  });

  it("splits a number at its decimal point", () => {
    expect(splitDecimal("62.79")).toEqual({ int: "62", frac: ".79" });
    expect(splitDecimal("-2.08")).toEqual({ int: "−2", frac: ".08" });
    expect(splitDecimal("$141,510")).toEqual({ int: "$141,510", frac: "" });
    expect(splitDecimal("12.5%")).toEqual({ int: "12", frac: ".5%" });
    expect(splitDecimal("12%")).toEqual({ int: "12", frac: "%" });
    expect(splitDecimal("(3)")).toEqual({ int: "(3", frac: ")" });
    expect(splitDecimal("(3.5)")).toEqual({ int: "(3", frac: ".5)" });
    expect(splitDecimal("1980–81")).toEqual({ int: "1980", frac: "–81" });
  });

  it.each([
    [
      ["12%", "12.5%", "3%"],
      ["12", "12", "3"],
    ],
    [
      ["(3)", "(3.5)", "(12)"],
      ["(3", "(3", "(12"],
    ],
    [
      ["3-5", "2.5", "10"],
      ["3", "2", "10"],
    ],
  ])("a suffix sits right of the point, so %j share one decimal x", (values, ints) => {
    const spec = oneTable({ header_row: ["Value"], rows: values.map((v) => [v]) });
    const { container } = render(<TableView spec={spec} renderMath={false} />);
    const cells = column(container, 0);
    const intBoxes = cells.map((td) => td.querySelector<HTMLElement>("[data-int]")!);
    // The point (or where it would be) is the right edge of the integer box: one width for all.
    expect(new Set(intBoxes.map((b) => b.style.minWidth)).size).toBe(1);
    expect(intBoxes.map((b) => b.textContent)).toEqual(ints);
    const layout = layoutTable(spec).decimal[0]!;
    for (const b of intBoxes) expect(textWidthEm(b.textContent!)).toBeLessThanOrEqual(layout.intEm);
    expect(cells.map((td) => td.textContent)).toEqual(values.map((v) => v.replace(/^-/, "−")));
  });

  it("text cells are left-aligned", () => {
    const spec = oneTable(fixture(COINS));
    const { container } = render(<TableView spec={spec} renderMath={false} />);
    for (const cell of column(container, 0)) {
      expect(cell.getAttribute("data-align")).toBe("left");
      expect(cell.className).toContain("text-left");
    }
    // A number among word labels is still a number; a word among numbers is still text.
    const mixed = layoutTable({
      ...twoWay,
      parts: [
        {
          kind: "table",
          id: "t1",
          header: ["UV index", "Days"],
          rows: [
            ["1", "9"],
            ["Cloudy", "4"],
          ],
        },
      ],
    });
    expect(mixed.rows.map((r) => r[0].align)).toEqual(["decimal", "left"]);
    // among values, words stand where the numbers do ("4,400 to 4,500" under "2,100")
    const values = layoutTable({
      ...twoWay,
      parts: [
        {
          kind: "table",
          id: "t1",
          header: ["Site", "Age"],
          rows: [
            ["Cave", "2,100"],
            ["Shore", "4,400 to 4,500"],
          ],
        },
      ],
    });
    expect(values.rows.map((r) => r[1].align)).toEqual(["decimal", "center"]);
  });

  it("blankCorner leaves the top-left header cell empty", () => {
    const { container, getAllByRole } = render(<TableView spec={twoWay} renderMath={false} />);
    const corner = container.querySelector("thead tr")!.children[0] as HTMLElement;
    expect(corner.tagName).toBe("TD");
    expect(corner.textContent).toBe("");
    expect(corner.hasAttribute("data-table-corner")).toBe(true);
    expect(getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "Black",
      "Brown",
      "Total",
    ]);
    expect(getAllByRole("rowheader").map((th) => th.textContent)).toEqual(["Male", "Female"]);
    // Old data marks the corner with an empty first heading, even in a one-cell header.
    const part = oneTable({ header_row: ["", "Black"], rows: [["Male", "4"]] }).parts[0];
    expect(part).toMatchObject({ kind: "table", blankCorner: true });
    const single = oneTable({ header_row: [""], rows: [["4"]] });
    expect(single.parts[0]).toMatchObject({ blankCorner: true });
    const { container: one } = render(<TableView spec={single} renderMath={false} />);
    expect(one.querySelector("thead th")).toBeNull();
    expect(one.querySelector("thead td[data-table-corner]")).not.toBeNull();
  });

  it("math in cells is typeset like question text", () => {
    const spec = oneTable(fixture(FRACTIONS));
    const { container } = render(<TableView spec={spec} />);
    const cell = column(container, 1)[0];
    const source = String.raw`$\dfrac{59}{15}$`;
    expect(cell.querySelector(".katex")).not.toBeNull();
    const { container: text } = render(<MathText text={source} />);
    expect(cell.firstElementChild!.innerHTML).toBe(text.firstElementChild!.innerHTML);
    expect(cell.getAttribute("data-align")).toBe("center");
    // A number written as math is still a number, aligned with the rest of its column.
    expect(column(container, 0)[0].getAttribute("data-align")).toBe("decimal");
    expect(column(container, 0)[0].textContent).toBe("1");
  });

  it("wrapper has overflow-x:auto and the table never sets a width wider than its container", () => {
    for (const id of [LAKES, COINS]) {
      const { container, unmount } = render(<TableView spec={oneTable(fixture(id))} />);
      const table = container.querySelector("table")!;
      const frame = table.parentElement!;
      expect(frame.className).toContain("overflow-x-auto");
      expect(frame.className).toContain("max-w-full");
      expect(container.querySelector("figure")!.className).toContain("max-w-full");
      expect(table.hasAttribute("width")).toBe(false);
      expect(table.style.width).toBe("");
      expect(table.style.minWidth).toBe("");
      expect(table.className).not.toMatch(/(^|\s)(min-)?w-(\[|screen|\d)/);
      for (const el of container.querySelectorAll<HTMLElement>("th, td, col")) {
        expect(el.style.width).toBe("");
        expect(el.hasAttribute("width")).toBe(false);
      }
      unmount();
    }
  });

  it("the scroll frame is a named, focusable region a keyboard can scroll", () => {
    const { container } = render(<TableView spec={oneTable(fixture(LAKES))} />);
    const frame = container.querySelector("table")!.parentElement!;
    expect(frame.tabIndex).toBe(0);
    expect(frame.getAttribute("role")).toBe("region");
    expect(frame.getAttribute("aria-label")).toBe(
      "Days per Winter That Lakes Have Surface Ice, scrollable table"
    );
    expect(frame.className).toContain("focus-visible:ring-[color:var(--figure-highlight)]");
    const { container: choice } = render(
      <TableView spec={twoWay} ariaLabel="Choice A data table" renderMath={false} />
    );
    expect(choice.querySelector("[role=region]")!.getAttribute("aria-label")).toBe(
      "Choice A data table, scrollable table"
    );
  });

  it("says to swipe a table wider than its frame, shows how much is left, and keeps the title and note in view", () => {
    const { container } = render(<TableView spec={oneTable(fixture(LAKES))} />);
    const frame = container.querySelector<HTMLElement>("[role=region]")!;
    const fade = (side: string) =>
      container.querySelector(`[data-fade=${side}]`)!.getAttribute("data-shown");
    const line = () => container.querySelector("[data-swipe-line]");
    const thumb = container.querySelector<HTMLElement>("[data-swipe-bar] > div")!;
    expect(fade("right")).toBe("false");
    expect(line()).toBeNull();
    const size = { scrollLeft: 0, clientWidth: 300, scrollWidth: 600 };
    for (const key of Object.keys(size) as (keyof typeof size)[])
      Object.defineProperty(frame, key, { configurable: true, get: () => size[key] });
    act(() => void fireEvent.scroll(frame));
    expect(fade("right")).toBe("true");
    expect(line()!.textContent).toContain("Swipe for more columns →");
    expect([thumb.style.left, thumb.style.width]).toEqual(["0%", "50%"]);
    const title = container.querySelector<HTMLElement>("caption > span")!;
    expect(title.className).toContain("sticky");
    expect(title.style.width).toBe("300px");
    // with columns hidden on both sides it points both ways
    size.scrollLeft = 150;
    act(() => void fireEvent.scroll(frame));
    expect(line()!.textContent).toContain("← Swipe for more columns →");
    size.scrollLeft = 300;
    act(() => void fireEvent.scroll(frame));
    expect(fade("right")).toBe("false");
    // At the last column the line goes quiet but keeps its room, so the table never jumps.
    // at the last column it points back
    expect(line()!.textContent).toContain("← Swipe for more columns");
    expect(thumb.style.left).toBe("50%");
    expect(container.querySelector("figure")!.hasAttribute("data-scrolled")).toBe(true);
    // The note stays in view the same way.
    const { container: noted } = render(
      <TableView spec={oneTable(fixture("53478b9e-852b-4a01-86b7-f4f57f510b67"))} />
    );
    expect(noted.querySelector("tfoot span.sticky")?.textContent).toContain("rounded");
  });

  it("is told when an explanation speaks of it, and gives up more to show its columns", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const wide = vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(900);
    const text = (explained: boolean) => {
      const { container } = render(
        <ExplainedTable.Provider value={explained}>
          <TableView spec={oneTable(fixture(LAKES))} />
        </ExplainedTable.Provider>
      );
      return container.querySelector("table")!.style.getPropertyValue("--table-text");
    };
    expect([text(false), text(true)]).toEqual(["1", "0.875"]);
    wide.mockRestore();
    vi.unstubAllGlobals();
  });

  it("an empty table renders with a clear no-data row", () => {
    const spec = oneTable({ header_row: ["x", "y"], rows: [] });
    const { container } = render(<TableView spec={spec} renderMath={false} />);
    expect(container.querySelectorAll("thead th")).toHaveLength(2);
    const empty = container.querySelector<HTMLElement>("td[data-table-empty]")!;
    expect(empty.textContent).toBe("No data");
    expect(empty.getAttribute("colspan")).toBe("2");
  });

  it("merged headings span their columns, with one header style", () => {
    const { container } = render(<TableView spec={oneTable(fixture(GRADES))} renderMath={false} />);
    const group = container.querySelector("th[scope=colgroup]")!;
    expect(group.textContent).toBe("Grade level");
    expect(group.getAttribute("colspan")).toBe("4");
    const heads = Array.from(container.querySelectorAll("thead th"));
    const style = (el: Element) =>
      el.className
        .split(/\s+/)
        .filter((c) => /^(font-|text-(center|left|right|base|lg|sm)|md:text-)/.test(c))
        .sort()
        .join(" ");
    expect(new Set(heads.map(style)).size).toBe(1);
  });

  it("uses one rule weight and only theme colors", () => {
    const { container } = render(<TableView spec={oneTable(fixture(LAKES))} />);
    const html = container.innerHTML;
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(html).not.toMatch(/border-(2|4|8)\b/);
    expect(html).not.toMatch(/rgb\(|hsl\(/);
  });

  it("tableDataToSpecs round-trips every one-table fixture in tests/fixtures/tables", () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(8);
    for (const f of fixtures.filter((f) => f.id !== TWO_TABLES)) {
      const data = dataOf(f);
      const spec = oneTable(data);
      const parsed = parseFigureSpec(spec);
      expect(parsed.ok, f.id).toBe(true);
      expect(spec.type).toBe("table");
      expect(spec.title).toBe(data.caption || undefined);
      const part = spec.parts[0];
      if (part.kind !== "table") throw new Error("not a table");
      expect(part.rows, f.id).toEqual(data.rows);
      expect(part.header, f.id).toEqual(data.header_row?.length ? data.header_row : undefined);
      expect(part.note, f.id).toBe(data.footer_note || undefined);
      expect(part.groups, f.id).toEqual(data.header_groups ?? undefined);
      // and it renders every cell
      const { container, unmount } = render(<TableView spec={spec} />);
      expect(container.querySelectorAll("tbody tr")).toHaveLength(data.rows.length);
      unmount();
    }
  });

  it("splits two tables stored side by side back into two tables (question 48122737)", () => {
    const data = fixture(TWO_TABLES);
    const specs = tableDataToSpecs(data);
    expect(specs).toHaveLength(2);
    expect(specs.map((s) => s.title)).toEqual(["Data Set A", "Data Set B"]);
    const [a, b] = specs.map((s) => s.parts[0]);
    if (a.kind !== "table" || b.kind !== "table") throw new Error("not a table");
    expect(a.header).toEqual(["Value", "Frequency"]);
    expect(b.header).toEqual(["Value", "Frequency"]);
    expect(a.rows).toEqual([
      ["\\(c\\)", "12"],
      ["\\(2c\\)", "21"],
      ["\\(3c\\)", "30"],
    ]);
    expect(b.rows).toEqual([
      ["\\(c\\)", "30"],
      ["\\(2c\\)", "21"],
      ["\\(3c\\)", "12"],
    ]);
    // Neither keeps the merged headings that joined them.
    expect(a.groups).toBeUndefined();
    expect(b.groups).toBeUndefined();
    for (const spec of specs) expect(parseFigureSpec(spec).ok).toBe(true);
  });

  it("keeps a real merged heading as one table, and splits only matching repeated columns", () => {
    // A blank corner over the row labels, then one heading over the rest: one table.
    expect(tableDataToSpecs(fixture(GRADES))).toHaveLength(1);
    expect(tableDataToSpecs(fixture("3fc9ceb1-73fd-4961-a9d0-3eec92084250"))).toHaveLength(1);
    const joined = {
      header_row: ["x", "y", "x", "y"],
      header_groups: [
        { label: "Table 1", span: 2 },
        { label: "Table 2", span: 2 },
      ],
      rows: [
        ["1", "2", "5", "6"],
        ["3", "4", "", ""],
      ],
      footer_note: "Note under both.",
    };
    const [one, two] = tableDataToSpecs(joined);
    // The shorter table ends where its cells do; the note goes under the last table.
    expect(one.parts[0]).toMatchObject({
      rows: [
        ["1", "2"],
        ["3", "4"],
      ],
    });
    expect(two.parts[0]).toMatchObject({ rows: [["5", "6"]], note: "Note under both." });
    expect(one.parts[0]).not.toHaveProperty("note");
    // Different columns under each heading, or a caption over both: one table.
    expect(tableDataToSpecs({ ...joined, header_row: ["x", "y", "x", "z"] })).toHaveLength(1);
    expect(tableDataToSpecs({ ...joined, caption: "Both" })).toHaveLength(1);
  });

  it("refuses data that is not a table", () => {
    expect(() => oneTable({ rows: "nope" })).toThrow(TableDataError);
    expect(() => oneTable({ rows: [["1"], [2, null]] })).not.toThrow();
    expect(() => oneTable(null)).toThrow(TableDataError);
  });
});

describe("table cell text", () => {
  it("treats counts, money, percents, degrees and ranges as numbers", () => {
    for (const v of [
      "12",
      "1,250",
      "3.5",
      "$4.99",
      "12.5%",
      "-3",
      "(42)",
      "1980-81",
      "10–20",
      "25°F",
      "-4°C",
      "90°",
    ])
      expect(isNumericCell(v), v).toBe(true);
    for (const v of [
      "Mexico",
      "United States",
      "12 countries",
      "Year 2",
      "",
      "°F",
      "25°Fahrenheit",
    ])
      expect(isNumericCell(v), v).toBe(false);
  });

  it("lines up degrees on the number like any other number", () => {
    expect(splitDecimal("25°F")).toEqual({ int: "25", frac: "°F" });
    expect(splitDecimal("-4.5°C")).toEqual({ int: "−4", frac: ".5°C" });
  });

  it("splits plain text into unbreakable words and leaves math for the math renderer", () => {
    expect(plainWords("Lake  Neusiedl 1980-81")).toEqual([
      "Lake",
      "  ",
      "Neusiedl",
      " ",
      "1980-81",
    ]);
    expect(plainWords("$x^2$")).toBeNull();
    expect(plainWords("\\frac{1}{2}")).toBeNull();
    expect(plainWords("<b>bold</b>")).toBeNull();
    expect(plainWords("___")).toBeNull();
    // A lone "$" is a currency sign, not math (golden review: the header
    // "Seigniorage per $1 issued (dollars)" broke inside its words).
    expect(plainWords("per $1 issued")).toEqual(["per", " ", "$1", " ", "issued"]);
    expect(plainWords("$a$ and $b$")).toBeNull();
  });

  it("keeps currency and unit symbols against the number", () => {
    expect(tightenUnits("$ 4.99")).toBe("$4.99");
    expect(tightenUnits("€ 1,250")).toBe("€1,250");
    expect(tightenUnits("12 %")).toBe("12%");
    expect(tightenUnits("(−$ 3)")).toBe("(−$3)");
    expect(tightenUnits("45 ¢")).toBe("45¢");
    for (const v of ["$4.99", "12.5%", "12 countries", "Year 2", "$x$"])
      expect(tightenUnits(v)).toBe(v);
  });
});
