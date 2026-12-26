import { describe, expect, it } from "vitest";
import {
  besideUnits,
  italicWords,
  italicsOf,
  keptPieces,
  printedMarks,
  withItalics,
} from "./printed-marks";

describe("printedMarks", () => {
  it("prints straight marks curly, one character for one", () => {
    const text = `Hall's painters' "changing minds," she said ("yes").`;
    expect(printedMarks(text)).toBe(`Hall’s painters’ “changing minds,” she said (“yes”).`);
    expect(printedMarks(text)).toHaveLength(text.length);
    expect(printedMarks(`" by John`)).toBe(`" by John`);
  });
  it("leaves feet, inches and a function's prime alone", () => {
    for (const t of [`5'10"`, `12" wide`, "f'(x)", "already “curly” and Poe’s"])
      expect(printedMarks(t)).toBe(t);
  });
  it("keeps a species' name whole, and nothing else", () => {
    expect(printedMarks("the ant P. ohioensis")).toBe("the ant P.\u00a0ohioensis");
    for (const t of ["the U.S. government", "vitamin D. The"]) expect(printedMarks(t)).toBe(t);
  });
});

describe("the italics of a question, in its explanation", () => {
  const names = italicsOf(["<i>S. rosetta</i> and <i>Nox</i>, <i>name</i>", null]);
  it("sets titles and species, not a word that was only stressed", () => {
    expect(names).toEqual(["S. rosetta", "Nox"]);
    expect(withItalics("{1:S. rosetta} is in Nox, by name; Noxious \\(Nox\\)", names)).toBe(
      "{1:<i>S. rosetta</i>} is in <i>Nox</i>, by name; Noxious \\(Nox\\)"
    );
  });
  it("keeps short pairs on one line", () => {
    expect(printedMarks("Lee et al. agree, so choice B is out, choices C and D too")).toBe(
      "Lee et\u00a0al. agree, so choice\u00a0B is out, choices C and D too"
    );
  });
});

it("keeps a number and its unit on one line", () => {
  expect(printedMarks("' characters")).toBe("’ characters"); // after a title in italics
  expect(printedMarks('he called it "')).toBe("he called it “"); // the light starts on the next word
  expect(printedMarks('"')).toBe('"');
  expect(printedMarks("8 cm tall, 5 mice")).toBe("8\u00a0cm tall, 5 mice");
});

it("keeps names with a number whole, and a dash with the word before it", () => {
  expect(printedMarks("On Line 1, Fantasy No. 3 (In 1975, 5 mice)")).toBe(
    "On Line\u00a01, Fantasy No.\u00a03 (In 1975, 5 mice)"
  );
  expect(keptPieces("the mycelium—a difference")).toEqual(["the ", "mycelium—", "a difference"]);
  expect(keptPieces("an x-intercept, 925–1125 CE")).toEqual([
    "an ",
    "x-intercept",
    ", ",
    "925–1125",
    " CE",
  ]);
  expect(keptPieces("a well-known 555-0123-99 fact")).toHaveLength(1);
});

it('curls the mark in "Group 1\'s", and keeps longer units with their number', () => {
  expect(printedMarks("Group 1's mean")).toBe("Group\u00a01’s mean");
  expect(printedMarks("in 21 seconds")).toBe("in 21\u00a0seconds");
  expect(printedMarks("574 kilograms")).toBe("574\u00a0kilograms");
  expect(printedMarks("90 TeV")).toBe("90\u00a0TeV");
});

it("keeps a number and the unit joined to it whole", () => {
  expect(keptPieces("the x-coordinate of")).toEqual(["the ", "x-coordinate", " of"]);
  expect(keptPieces("a 3.0-ounce serving")).toEqual(["a ", "3.0-ounce", " serving"]);
  expect(keptPieces("a 24-ton stone, a 4-year plan")).toEqual([
    "a ",
    "24-ton",
    " stone, a ",
    "4-year",
    " plan",
  ]);
});

it("keeps a name of two parts whole", () => {
  expect(keptPieces("on Jay-Z’s album")).toEqual(["on ", "Jay-Z", "’s album"]);
  expect(keptPieces("by Moreno-Garcia, 2020")).toEqual(["by ", "Moreno-Garcia", ", 2020"]);
  expect(keptPieces("a TiO2-NP film")).toEqual(["a ", "TiO2-NP", " film"]);
  // a longer chain may still break, and so may an ordinary compound
  expect(keptPieces("the Paris-Lyon-Nice line, a well-known one")).toHaveLength(1);
});

it("knows a stressed word of a choice from the names", () => {
  const texts = ["to tell thee a <i>secret</i> from <i>Blue Beard</i>"];
  expect(italicWords(texts)).toEqual(["Blue Beard", "secret"]);
  expect(italicsOf(texts)).toEqual(["Blue Beard"]);
});

it("leaves a name upright that the question also sets upright", () => {
  expect(italicsOf(["In <i>Molloy</i>, Molloy rides on. <i>Emma</i> came first."])).toEqual([
    "Emma",
  ]);
});

it("keeps an element's number and an ending with their letters", () => {
  expect(keptPieces("of U-238 and -ly adverbs")).toEqual([
    "of ",
    "U-238",
    " and ",
    "-ly",
    " adverbs",
  ]);
  expect(printedMarks("in LH 4 cells")).toBe("in LH\u00a04 cells");
});

it("keeps a short formula and a time on their line", () => {
  expect(printedMarks("where K = 82v² at 12 p.m.")).toBe(
    "where K\u00a0=\u00a082v² at 12\u00a0p.m."
  );
  expect(printedMarks("the area = 5")).toBe("the area = 5");
});

it("knows words that a passage speaks of as words, and leaves one stressed word alone", () => {
  expect(italicsOf(["from <i>cacao</i> and <i>puma</i>, not here"])).toEqual(["cacao", "puma"]);
  expect(italicsOf(["there is no <i>name</i>"])).toEqual([]);
  expect(italicsOf(["the ending <i>-ly</i>"])).toEqual(["-ly"]);
});

it("keeps a name with its initial, a day with its month, and a short hyphen whole", () => {
  expect(printedMarks("chef J. Kenji López-Alt")).toContain("J.\u00a0Kenji");
  expect(printedMarks("on January 17, 1893")).toContain("January\u00a017");
  expect(printedMarks("in May 1893")).toContain("May 1893");
  expect(keptPieces("the co-op opened")).toContain("co-op");
  expect(keptPieces("ends in “-s,”")).toContain("-s");
});

it("keeps a square unit with its number", () => {
  expect(printedMarks("an area of 30 cm² or 81 mm²")).toBe("an area of 30\u00a0cm² or 81\u00a0mm²");
});

it("keeps a surname with the initials before it", () => {
  expect(printedMarks("by George E. Bentley")).toContain("E.\u00a0Bentley");
  expect(printedMarks("P.F. MacNeilage")).toContain("P.F.\u00a0MacNeilage");
  expect(printedMarks("in the U.S. The law")).toContain("U.S.");
});

it("keeps the name of a planet whole", () => {
  expect(keptPieces("the planet K2-18b orbits")).toContain("K2-18b");
  expect(printedMarks("about 2.5 Ga ago")).toContain("2.5\u00a0Ga");
});

it("keeps a letter that is a name with its noun", () => {
  expect(printedMarks("the mean of data set A is")).toContain("set\u00a0A");
  expect(printedMarks("Statement I is true of set S.")).toBe("Statement\u00a0I is true of set S.");
  for (const same of ["In class I read", "at noon A dog", "the BBC", "a set is"])
    expect(printedMarks(same)).toBe(same);
});

it("keeps the italics and the hyphens of words from another language", () => {
  expect(italicsOf(["a <i>mingei</i> bowl, and <i>mingei</i> is"])).toEqual(["mingei"]);
  expect(italicsOf(["not a <i>secret</i> at all"])).toEqual([]);
  expect(withItalics("The Bird's Nest", ["The Bird’s Nest"])).toContain("<i>");
  expect(withItalics("the strip Mo\u00a0Bay.", ["Mo Bay"])).toBe("the strip <i>Mo\u00a0Bay</i>.");
  expect(italicsOf(["<i>24 Hours at Sea</i>, <i>1984</i>"])).toEqual(["24 Hours at Sea"]);
  expect(keptPieces("misip-lin")).toContain("misip-lin");
  expect(keptPieces("the word “lataf-kan,” too")).toContain("lataf-kan");
  expect(printedMarks("3 billion years")).toContain("3\u00a0billion");
});

it("knows the units that questions use after a number", () => {
  for (const unit of ["mph", "percent", "liters", "milliliters", "tons", "decibels", "BCE", "CE"])
    expect(printedMarks(`about 14 ${unit} or less`)).toBe(`about 14\u00a0${unit} or less`);
  expect(printedMarks("14 pointed leaves and 3 cell types")).toBe(
    "14 pointed leaves and 3 cell types"
  );
});

it("keeps a number and its unit together when a light begins or ends between them", () => {
  expect(besideUnits("The speed is 210 ", undefined, "feet per second")).toBe(
    "The speed is 210\u00a0"
  );
  expect(besideUnits(" feet long.", "63")).toBe("\u00a0feet long.");
  expect(besideUnits("In 1998 ", undefined, "the river")).toBe("In 1998 ");
  expect(printedMarks("55 square nautical miles")).toBe("55\u00a0square nautical miles");
  expect(printedMarks("27 cubic\u00a0centimeters.")).toBe("27\u00a0cubic\u00a0centimeters.");
  expect(printedMarks("1 decimeter, 8 dm")).toBe("1\u00a0decimeter, 8\u00a0dm");
});
