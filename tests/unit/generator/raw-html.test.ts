import { describe, expect, it } from "vitest";
import { hasRawHtml } from "../../../scripts/generator/raw-html";

describe("hasRawHtml", () => {
  it("finds real tags", () => {
    for (const t of [
      "In the <i>xy</i>-plane, the circle",
      "the <u>underlined</u> portion",
      "<b>Note:</b> x > 0",
      '<span class="v">x</span>',
      "<p>Which choice</p>",
      "first line<br>second line",
      "first line<br/>second line",
      "a stray closing tag </i> left behind",
      "<sup>2</sup> and <sub>1</sub>",
      "<s>old</s> new",
    ])
      expect(hasRawHtml(t), t).toBe(true);
  });

  it("ignores inequalities with single-letter variables", () => {
    for (const t of [
      "$a<r<b$ and $r>c$",
      "If $a<b$ and $b>c$, which is true?",
      "$x<i$ and $i>2$",
      "$0<u<1$, $u>0$",
      "$p<q$ where $p>0$",
      "$s<t$ and $s>-1$",
      "For $a<b$,\nthen $b>c$ holds",
      "x < b and b > 2",
      "a<b>c",
      "$2<p<7$ and later $q>p$",
      "\\(b<5\\) and \\(b>1\\)",
    ])
      expect(hasRawHtml(t), t).toBe(false);
  });
});
