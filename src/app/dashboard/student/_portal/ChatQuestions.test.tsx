import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./sound", () => ({ tick: () => {} }));

import { Card } from "./ChatQuestions";

// An invented question in the stored shape: underline and italic marks and inline math.
const q = {
  skill: "Words in context",
  section: "Reading and Writing" as const,
  from: "Daily 10, Dec 2",
  prompt: "Which choice completes the <u>underlined</u> part, where <i>n</i> is $n^2$?",
  choices: ["<u>one</u>", "two"],
  flagged: false,
};

describe("a question shared in Chat", () => {
  it("draws underline, italics and math as the Mistake Log does, never the raw marks", () => {
    const html = renderToStaticMarkup(<Card q={q} full />);
    expect(html).not.toContain("&lt;u&gt;");
    expect(html).not.toContain("&lt;i&gt;");
    expect(html).not.toContain("$n^2$");
    expect(html).toContain("<u");
    expect(html).toContain("katex");
  });
});
