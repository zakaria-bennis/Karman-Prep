// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import { after, noteTyped, typedFor, type Trail } from "./calculator-trail";

const through = (...states: string[][]) =>
  states.reduce<Trail | undefined>(
    (t, rows) =>
      after(
        t,
        rows.map((latex, i) => ({ id: String(i), latex }))
      ),
    undefined
  )!;
beforeEach(() => sessionStorage.clear());

it("a line being typed is one line, and rubbing it out loses nothing", () => {
  expect(through(["4x"], ["4x+6"], ["4x+6=22"], ["4x"], [""]).typed.map((t) => t.latex)).toEqual([
    "4x+6=22",
  ]);
});

it("a line changed into another keeps both", () => {
  noteTyped("run:q1", [{ id: "1", latex: "4x+6=22" }]);
  noteTyped("run:q1", [{ id: "1", latex: "4x-6=22" }]);
  expect(typedFor("run:q1")).toEqual([
    { math: "4x+6=22", gone: true },
    { math: "4x-6=22", gone: false },
  ]);
});

it("everything deleted is still known, for its own question only", () => {
  noteTyped("run:q1", [{ id: "1", latex: "y=x^2" }]);
  noteTyped("run:q1", [{ id: "1", latex: "" }]);
  expect(typedFor("run:q1")).toEqual([{ math: "y=x^2", gone: true }]);
  expect(typedFor("run:q2")).toEqual([]);
});

it("storage that holds something else is no trail", () => {
  sessionStorage.setItem("karman.calculator.trail", '{"a":1}');
  expect(typedFor("run:q1")).toEqual([]);
});
