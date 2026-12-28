// @vitest-environment jsdom
// Only a choice's letter wears the circle. The words of a choice can hold italics or bold of their own
// (a title, a word in another language), and those stay words in the line.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

afterEach(() => {
  document.head.innerHTML = document.body.innerHTML = "";
});

it.each([
  ["the Mistake Log", "src/app/dashboard/student/_portal/mistakeLog.module.css", "i"],
  ["a question sent in Chat", "src/app/dashboard/student/_portal/chatQuestions.module.css", "b"],
  ["a teacher's review", "src/app/school/_portal/review.module.css", "i"],
])("%s circles the letter and never the words", (_, file, tag) => {
  const css = readFileSync(join(process.cwd(), file), "utf8");
  const rules = css.match(/^\.choices[^{}]*\{[^}]*\}/gm) ?? [];
  document.head.innerHTML = `<style>${rules.join("\n")}</style>`;
  document.body.innerHTML = `<ol class="choices"><li><${tag} id="letter">D</${tag}><span>by the Karen (<${tag} id="word">hta</${tag}>)</span></li></ol>`;
  const look = (id: string) => getComputedStyle(document.getElementById(id)!);
  expect(look("letter").display).toBe("grid");
  expect(look("letter").borderRadius).toBe("50%");
  expect(look("word").display).toBe("inline");
  expect(look("word").borderRadius).not.toBe("50%");
});
