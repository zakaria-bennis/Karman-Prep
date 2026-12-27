import { expect, it } from "vitest";
import { plainWords } from "./table";

it("keeps an initial with the name after it, and splits nothing else", () => {
  expect(plainWords("Martin G. Jalkotzy")).toEqual(["Martin", " ", "G.\u00a0Jalkotzy"]);
  expect(plainWords("units sold")).toEqual(["units", " ", "sold"]);
});
