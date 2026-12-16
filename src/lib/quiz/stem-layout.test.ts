import { describe, expect, it } from "vitest";
import {
  layoutStem,
  readingPart,
  splitMathStem,
  unwrapMathProse,
  unwrapProse,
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

describe("splitMathStem (a math question with a figure)", () => {
  it("puts the setup left and the last sentence right", () => {
    expect(
      splitMathStem("The table shows a club's weekly sign-ups. How many joined in week 3?")
    ).toMatchObject({
      lead: "The table shows a club's weekly sign-ups.",
      ask: "How many joined in week 3?",
    });
  });
  it("does not cut inside a decimal", () => {
    const s =
      "A shop sells pens for $1.25 each and pads for $3.50 each. A buyer spends $22.75 in all. How many pads did the buyer get?";
    expect(splitMathStem(s)?.ask).toBe("How many pads did the buyer get?");
  });
  it("never picks a note in brackets as the question", () => {
    const s =
      "A runner covers 5 laps of a 400-meter track. How many miles does she run? (Use 1 mile = 1,600 meters.)";
    expect(splitMathStem(s)).toMatchObject({
      lead: "A runner covers 5 laps of a 400-meter track.",
      ask: "How many miles does she run? (Use 1 mile = 1,600 meters.)",
    });
  });
  it("keeps a note on its own line with the question above it", () => {
    const s =
      "The graph shows a tank draining.\nWhat is the rate, in liters per minute?\n(Round to the nearest whole number.)";
    expect(splitMathStem(s)?.ask).toBe(
      "What is the rate, in liters per minute?\n(Round to the nearest whole number.)"
    );
  });
  it("never cuts inside math that runs over lines", () => {
    const s = "$$\\begin{aligned} x &= 1 \\\\\nY &= 2\\end{aligned}$$ What is y?";
    expect(splitMathStem(s)).toBeNull();
  });
  it("does not cut a sentence at a stored line break", () => {
    const s = "The system has one solution (x, y). What is the value of\nx + y?";
    expect(splitMathStem(s)?.ask).toBe("What is the value of\nx + y?");
  });
  it("cuts after an equation on its own line", () => {
    expect(splitMathStem("f(x) = 3x + 2\nWhat is f(5)?")?.ask).toBe("What is f(5)?");
  });
  it("leaves a lone question whole", () => {
    expect(splitMathStem("What is the area of the triangle shown?")).toBeNull();
  });
  it("closes up a run of blank lines", () => {
    expect(splitMathStem("A survey of gamers.\n\n\nWhich group is largest?")?.lead).toBe(
      "A survey of gamers."
    );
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
