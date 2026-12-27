import { describe, expect, it } from "vitest";
import {
  layoutStem,
  readingPart,
  underlineNamedPortion,
  unwrapMathProse,
  unwrapProse,
  verseLines,
} from "./stem-layout";

describe("unwrapProse", () => {
  it("joins a sentence the PDF broke across lines", () => {
    expect(unwrapProse("“The Sad Fortunes of the Rev. Amos\nBarton.” The Countess")).toBe(
      "“The Sad Fortunes of the Rev. Amos Barton.” The Countess"
    );
  });
});

describe("layoutStem", () => {
  it("keeps paragraphs, flows each one, and sets the question last", () => {
    const blocks = layoutStem(
      "The following text is from a story.\n\nIt is true, the countess was a little vain, a\nlittle given to white lies.\n\nWhich choice best states the main idea of the text?"
    );
    expect(blocks).toEqual([
      { kind: "prose", text: "The following text is from a story." },
      {
        kind: "prose",
        text: "It is true, the countess was a little vain, a little given to white lies.",
      },
      { kind: "prompt", text: "Which choice best states the main idea of the text?" },
    ]);
  });

  it("moves a question asked before the passage to after it", () => {
    const blocks = layoutStem(
      "Which choice best describes the overall structure of the text?\n\nThe HMS <i>Algerine</i> is one of three million wrecks."
    );
    expect(blocks.map((b) => b.kind)).toEqual(["prose", "prompt"]);
    expect(blocks[0]).toEqual({
      kind: "prose",
      text: "The HMS <i>Algerine</i> is one of three million wrecks.",
    });
  });

  it("turns notes into a list, with the lead line and the question apart", () => {
    const blocks = layoutStem(
      "While researching a topic, a student has taken the following notes:\n• Snow hydrologist Julie Koeberle maintains stations.\n• They are called SNOTEL sites.\n• There are around 90 sites\nthroughout Wyoming.\n\nThe student wants to emphasize the number of sites. Which choice most effectively uses relevant information from the notes to accomplish this goal?"
    );
    expect(blocks).toEqual([
      {
        kind: "prose",
        text: "While researching a topic, a student has taken the following notes:",
      },
      {
        kind: "notes",
        items: [
          "Snow hydrologist Julie Koeberle maintains stations.",
          "They are called SNOTEL sites.",
          "There are around 90 sites throughout Wyoming.",
        ],
      },
      {
        kind: "prompt",
        text: "The student wants to emphasize the number of sites. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      },
    ]);
  });

  it("reads '- ' lines as notes too", () => {
    const blocks = layoutStem("- One fact.\n- Another fact.");
    expect(blocks).toEqual([{ kind: "notes", items: ["One fact.", "Another fact."] }]);
  });

  it("keeps a poem's lines", () => {
    const blocks = layoutStem(
      "The following text is from a 1920 poem.\n\nI wandered lonely as a cloud\nThat floats on high o'er vales and hills,\nWhen all at once I saw a crowd\n\nWhich choice best describes the text?"
    );
    expect(blocks[1]).toEqual({
      kind: "verse",
      text: "I wandered lonely as a cloud\nThat floats on high o'er vales and hills,\nWhen all at once I saw a crowd",
    });
  });

  it("parts a poem's intro line from its lines when no blank line sits between", () => {
    const blocks = layoutStem(
      "The following text is Emily Dickinson’s circa 1859 poem “Setting Sail.”\nExultation is the going\nOf an inland soul to sea,—\nPast the houses, past the headlands,\nInto deep eternity!\n\nWhich choice best states the main idea of the text?"
    );
    expect(blocks.map((b) => b.kind)).toEqual(["prose", "verse", "prompt"]);
  });

  it("reads 'Text1' with no space as a label", () => {
    expect(layoutStem("Text1\nA view.")[0]).toEqual({ kind: "label", text: "Text 1" });
  });

  it("labels Text 1 and Text 2", () => {
    const blocks = layoutStem(
      "Text 1\nScientists long held one view.\n\nText 2\nNew work suggests\nanother.\n\nWhich choice best describes how Text 2 relates to Text 1?"
    );
    expect(blocks.map((b) => b.kind)).toEqual(["label", "prose", "label", "prose", "prompt"]);
    expect(blocks[3]).toEqual({ kind: "prose", text: "New work suggests another." });
  });

  it("splits off a question run straight on after a blank, with no empty line between", () => {
    const blocks = layoutStem(
      "Old maps show a river town. Since floods also struck, it seems unlikely that ______\nWhich choice most logically completes the text?"
    );
    expect(blocks.map((b) => b.kind)).toEqual(["prose", "prompt"]);
    expect(blocks[1]).toEqual({
      kind: "prompt",
      text: "Which choice most logically completes the text?",
    });
  });

  it("sets apart a question stored on the passage's own last line", () => {
    const blocks = layoutStem(
      "A potter fired three glazes, and only the last one held. The potter concluded that ______ Which choice most logically completes the text?"
    );
    expect(blocks).toEqual([
      {
        kind: "prose",
        text: "A potter fired three glazes, and only the last one held. The potter concluded that ______",
      },
      { kind: "prompt", text: "Which choice most logically completes the text?" },
    ]);
  });

  it("sets apart a question asked first in the same paragraph as its passage", () => {
    const parts = readingPart(
      "Which choice best states the main idea of the text? Owls hunt by sound. Their ears sit at different heights.",
      "ask"
    );
    expect(parts).toEqual([
      { kind: "prompt", text: "Which choice best states the main idea of the text?" },
    ]);
  });

  it("keeps a poem's question out of the poem's lines", () => {
    const blocks = layoutStem(
      "The following poem is about rain.\nSoft on the roof\nIt hums all night\nWhich choice best states the main purpose of the text?"
    );
    expect(blocks.at(-1)).toEqual({
      kind: "prompt",
      text: "Which choice best states the main purpose of the text?",
    });
  });

  it("keeps a student's goal with the question", () => {
    const ask = readingPart(
      "While researching, a student took these notes:\n- Owls hunt at night.\n- Owls hear well.\n\nA student wants to stress how owls hunt. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      "ask"
    );
    expect(ask).toHaveLength(1);
    expect((ask[0] as { text: string }).text).toMatch(/^A student wants/);
  });

  it("leaves a fill-in-the-blank passage and its question in order", () => {
    const blocks = layoutStem(
      "The shark's temperature is ______ that classification.\n\nWhich choice completes the text with the most logical and precise word or phrase?"
    );
    expect(blocks.map((b) => b.kind)).toEqual(["prose", "prompt"]);
  });
});

describe("unwrapMathProse", () => {
  it("joins words broken across lines and keeps equation lines", () => {
    const src =
      "y = 2,600(a)ˣ\nThe given equation gives the number. According\nto the equation, what is y?";
    const out = unwrapMathProse(src);
    expect(out).toBe(
      "y = 2,600(a)ˣ\nThe given equation gives the number. According to the equation, what is y?"
    );
    expect(out.length).toBe(src.length);
  });
});

describe("unwrapProse dashes", () => {
  it("closes up a dash split across the break", () => {
    expect(unwrapProse("a wide distinction --\n- why it must")).toBe(
      "a wide distinction --- why it must"
    );
  });
});

describe("readingPart", () => {
  const text = "A passage.\n\nWhich choice best states the main idea of the text?";
  it("splits the passage from the question", () => {
    expect(readingPart(text, "lead")).toEqual([{ kind: "prose", text: "A passage." }]);
    expect(readingPart(text, "ask")).toEqual([
      { kind: "prompt", text: "Which choice best states the main idea of the text?" },
    ]);
  });
  it("keeps everything in the question pane when there is no question to split off", () => {
    expect(readingPart("Just words.", "lead")).toEqual([]);
    expect(readingPart("Just words.", "ask")).toEqual([{ kind: "prose", text: "Just words." }]);
  });
});

describe("unwrapMathProse equations", () => {
  it("keeps two equations on their own lines", () => {
    expect(unwrapMathProse("y = x² − 37x\ny = 2x + 1")).toBe("y = x² − 37x\ny = 2x + 1");
  });
  it("keeps a line that starts with a variable", () => {
    expect(unwrapMathProse("where a is a constant\nb = 4")).toBe("where a is a constant\nb = 4");
  });
});

describe("the student's goal goes with the question", () => {
  it("joins the goal to the question, never the notes", () => {
    const blocks = layoutStem(
      "While researching a topic, a student has taken the following notes:\n• Maple trees turn red in fall.\n• Oak trees turn brown in fall.\n\nThe student wants to contrast the two trees.\n\nWhich choice most effectively uses relevant information from the notes to accomplish this goal?"
    );
    expect(blocks.at(-1)).toEqual({
      kind: "prompt",
      text: "The student wants to contrast the two trees. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
    });
    expect(blocks.some((b) => b.kind === "prose" && /student wants/.test(b.text))).toBe(false);
  });
});

describe("unwrapMathProse joins after a one-letter word and before a number", () => {
  it("joins 'after a\\nstudy' and 'by\\n50%'", () => {
    expect(unwrapMathProse("hours after a\nstudy began, rising by\n50% every day")).toBe(
      "hours after a study began, rising by 50% every day"
    );
  });
});

describe("a named underlined portion", () => {
  const ask =
    "Which choice best describes the function of the underlined portion in the text as a whole?";
  it("underlines the words in the passage and drops the line that named them", () => {
    const text = `Bees dance. Some studies say the dance maps food, but others disagree.\n\nUnderlined portion: “Some studies say the dance maps food,”\n${ask}`;
    expect(underlineNamedPortion(text)).toBe(
      `Bees dance. <u>Some studies say the dance maps food,</u> but others disagree.\n\n${ask}`
    );
    const blocks = layoutStem(text);
    expect(blocks.map((b) => b.kind)).toEqual(["prose", "prompt"]);
    expect(JSON.stringify(blocks)).not.toContain("Underlined portion");
  });
  it("leaves the text as stored when the words are not in the passage exactly once", () => {
    const text = `Bees dance.\n\nUnderlined portion: “Wasps sing,”\n\n${ask}`;
    expect(underlineNamedPortion(text)).toBe(text);
  });
});

// Invented stems only: the repository is public. Each one copies the shape of a live question.
describe("unwrapMathProse sentences broken mid-line", () => {
  // the shape of the question in the founder's screenshot (2026-12-20): lines ending "a" and "by"
  const pond =
    "\\(F(t) = 4{,}000\\left(\\frac{5}{4}\\right)^{\\frac{3t}{7}}\\)\nThe function \\(F\\) gives the estimated number of fish in a pond \\(t\\) weeks after a\ncount began. According to the function, the number of fish is estimated to grow by\n25% every \\(d\\) days. What is the value of \\(d\\)?";
  it("joins a break after a one-letter word and before a number, and keeps the equation line", () => {
    const out = unwrapMathProse(pond);
    expect(out.split("\n")).toHaveLength(2);
    expect(out).toContain("weeks after a count began");
    expect(out).toContain("grow by 25% every");
    expect(out.length).toBe(pond.length);
  });
  it.each([
    [
      "The club has a budget of\n$310. How many shirts can it buy?",
      "The club has a budget of $310. How many shirts can it buy?",
    ],
    ["What is the value of\n\\(\\cos(M)\\)?", "What is the value of \\(\\cos(M)\\)?"],
    [
      "in square yards, of this garden? (1 yard =\n3 feet)",
      "in square yards, of this garden? (1 yard = 3 feet)",
    ],
    [
      "one of the triangle’s sides is\n9. What is its perimeter?",
      "one of the triangle’s sides is 9. What is its perimeter?",
    ],
    [
      "The function \\(R(x) = 240(1.03)^{x}\\)\nmodels the rent of a shop",
      "The function \\(R(x) = 240(1.03)^{x}\\) models the rent of a shop",
    ],
  ])("joins %j", (src, want) => {
    expect(unwrapMathProse(src)).toBe(want);
  });
  it("closes up a word hyphenated across the break without changing the length", () => {
    const src = "the number of 6-\nfoot boards that the mill cuts";
    const out = unwrapMathProse(src);
    expect(out).toBe("the number of 6-\u2060foot boards that the mill cuts");
    expect(out.length).toBe(src.length);
  });
  it.each([
    "The table shows the number of pens of each color.\nIf one of these pens is picked at random, what is the probability?",
    "Which of the following must be true?\nI. The mean height\nII. The median height",
    "Data set P: 4, 7, 9, 12, 18\nData set Q: 5, 8, 10, 13, m\nData sets P and Q each consist of 5 values.",
    "31, 44, 45, 52, 27, 29\nWhat is the median of the data set shown?",
    "$$5x + 6y = 2$$\n$$kx + 18y = 9$$\nIn the given system, k is a constant.",
    "The given expression can be rewritten as\nc(2x² + 5x + 11)",
    "Average rainfall\nBased on the frequency table, what is the greatest value?",
    "A system:\nx + 4y = 2\nx − 4y = 8\nWhat is x?",
    "First paragraph of words here\n\nsecond paragraph",
  ])("keeps the lines of %j", (src) => {
    expect(unwrapMathProse(src)).toBe(src);
  });
});

describe("faults the live check found (2026-12-20)", () => {
  it("makes a sentence broken by an empty line whole again", () => {
    expect(
      layoutStem("The otter swam to the far\n\nbank of the river.\n\nWhich choice is best?")[0]
    ).toEqual({ kind: "prose", text: "The otter swam to the far bank of the river." });
  });
  it("keeps two real paragraphs, and a poem, apart", () => {
    expect(layoutStem("The otter swam.\n\nit was cold.\n\nWhich choice is best?")).toHaveLength(3);
    expect(
      layoutStem("A poem.\n\nThe river runs\nand runs and\n\nruns away\nand on\n\nWhat is it?")
        .length
    ).toBeGreaterThan(3);
  });
  it("underlines words a line names instead of printing the line", () => {
    const claim = layoutStem(
      "Otters play. They play to learn.\nUnderlined claim: They play to learn.\n\nWhich finding supports the underlined claim?"
    );
    expect(claim[0]).toMatchObject({ text: "Otters play. <u>They play to learn.</u>" });
    const word = layoutStem(
      "She placed him near forty.\n\nThe word placed is underlined in the excerpt.\n\nWhat does “placed” mean?"
    );
    expect(word[0]).toMatchObject({ text: "She <u>placed</u> him near forty." });
    expect(word).toHaveLength(2);
  });
  it("keeps a poem's lines when only the line over it says that it is a poem", () => {
    const lines = "The gate stands open wide\nAnd past the wall\nThe orchard sleeps";
    const intro = "The following text is from a 1925 poem.";
    expect(layoutStem(lines, { prompt: false, intro })).toEqual([{ kind: "verse", text: lines }]);
    expect(layoutStem(lines, { prompt: false })[0].kind).toBe("prose");
  });
});

describe("lines of a poem", () => {
  it("closes words that run on over a line, and opens them again", () => {
    expect(verseLines("a <u>long\nroad</u> home\n[[i]]and\nback[[/i]]")).toEqual([
      "a <u>long</u>",
      "<u>road</u> home",
      "[[i]]and[[/i]]",
      "[[i]]back[[/i]]",
    ]);
  });
  it("knows verse in a play, and leaves a play's prose alone", () => {
    const kinds = (lines: string) =>
      layoutStem(`The following text is from a 1601 play.\n\n${lines}\n\nWhat is it?`).map(
        (b) => b.kind
      );
    expect(kinds("There is a <u>fair</u> day,\nAnd though it ends\nI will be glad")).toContain(
      "verse"
    );
    expect(kinds("He came in and sat\ndown beside the fire\nand said nothing.")).not.toContain(
      "verse"
    );
  });
});

it("begins the second text at its label, with no empty line before it too", () => {
  const blocks = layoutStem("Text 1\nOne is here.\nText 2\nTwo is here.\n\nWhat is it?");
  expect(blocks.map((b) => b.kind)).toEqual(["label", "prose", "label", "prose", "prompt"]);
});

it("reads notes with an empty line after each as one list", () => {
  const blocks = layoutStem(
    "A student took notes:\n\n• One.\n\n• Two.\n\n• Three.\n\nWhich choice is best?"
  );
  expect(blocks.find((b) => b.kind === "notes")).toMatchObject({
    items: ["One.", "Two.", "Three."],
  });
});

it("gives a label with a colon a line of its own", () => {
  const blocks = layoutStem(
    "Text 1: The island split.\nText 2: Buckley found an age.\nBased on the texts, what would the author of Text 2 most likely say?"
  );
  expect(blocks.map((b) => b.kind).filter((k) => k === "label")).toHaveLength(2);
  expect(blocks.map((b) => ("text" in b ? b.text : ""))).toContain("Buckley found an age.");
});

it("sets an equation whose power is a letter apart, like any other equation", () => {
  const src = "The function g is defined by\ng(x) = cˣ + d\nwhere c and d are positive constants.";
  expect(unwrapMathProse(src)).toBe(src);
});
