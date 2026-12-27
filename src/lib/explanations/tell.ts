/*
 * An explanation as it is told to an AI: the same steps, under the same numbers, that the student has on
 * their screen (./guide.ts), so "step 2" means one thing to both. The tutor under a question teaches from it
 * (question-ask/model.ts), and a new question is written to need the same steps (remix/brief.ts). Pure.
 */
import { uncolored, type Guide } from "./guide";
import { work } from "./guide-text";

const line = (c: Guide["calculator"][number]) =>
  [
    c.line && `type \\(${c.line}\\)`,
    c.fit && `pick ${c.fit} from the regression menu`,
    c.slider && `slider from ${c.slider.min} to ${c.slider.max}, step ${c.slider.step}`,
    c.slide !== undefined && `move the slider to ${c.slide}`,
    c.point && `press the point (${c.point.join(", ")})`,
  ]
    .filter(Boolean)
    .join("; ");

const numbered = (steps: Guide["steps"]) =>
  steps.map((s, i) =>
    [
      `Step ${i + 1}.`,
      s.lead && `${uncolored(s.lead)}.`,
      uncolored(s.say),
      s.math && work(s.math),
      s.out?.length && `(Ruled out so far: ${s.out.join(", ")}.)`,
    ]
      .filter(Boolean)
      .join(" ")
  );

export function tellGuide(g: Guide): string {
  const part = (name: string, lines: readonly string[]) =>
    lines.length ? `${name}\n${lines.join("\n")}` : null;
  return [
    part("The steps", numbered(g.steps)),
    part(
      "On the calculator",
      g.calculator.length
        ? g.calculator.map(
            (c, i) => `${i + 1}. ${[line(c), uncolored(c.why)].filter(Boolean).join(": ")}`
          )
        : g.keys.map((k) => [k.lead, k.say, k.math && work(k.math)].filter(Boolean).join(" "))
    ),
    part(
      "Why each wrong answer is wrong",
      Object.entries(g.wrong).map(([answer, w]) => `${answer}: ${uncolored(w.say)}`)
    ),
    part(
      "What kind each choice is",
      Object.entries(g.kinds).map(([letter, kind]) => `${letter}: ${kind}`)
    ),
    part(
      "Words",
      g.meanings.map((m) => `${m.word}: ${m.means}`)
    ),
    g.next && `Next time: ${uncolored(g.next)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
