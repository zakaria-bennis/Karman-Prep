// Every step of every lesson, checked: its shape, its words, and its math. A step's `at` gives values that
// have to make its right lines true and its wrong ones false.
import katex from "katex";
import { describe, expect, it } from "vitest";
import { SKILLS72, skill72 } from "@/lib/skills/ids72";
import { plainOf, piecesOf, placesOf } from "@/app/dashboard/student/_portal/lesson/words";
import { amount, linesOf, told } from "./checks/truth";
import { GRAMMAR, RULES_OF, grammarParts, isGrammarId, lessonOfRule } from "./grammar";
import { playableFor } from "./playable";
import type { GuidedStep, Part, Playable, Step } from "./steps";

const IDS = [...GRAMMAR.map((g) => g.id), ...SKILLS72.map((s) => s.id)];
const LESSONS = new Map<string, Playable | null>(
  await Promise.all(IDS.map(async (id) => [id, await playableFor(id)] as const))
);
const PARTS = new Map<string, Part>();
for (const l of LESSONS.values()) for (const p of l?.parts ?? []) PARTS.set(p.id, p);
const GUIDED = [...PARTS.values()].flatMap((p) =>
  p.steps.flatMap((step, i) => (step.do === "try" ? [] : [{ at: `${p.id}:${i}`, step }]))
);

const textsOf = (step: GuidedStep): string[] => {
  const own = [step.say, step.ask ?? "", step.why];
  switch (step.do) {
    case "fill":
      return [...own, step.text, step.more ?? "", ...step.tiles, ...step.no.map((n) => n ?? "")];
    case "place":
      return [...own, step.text, step.no];
    case "tap":
      return [...own, step.text, step.fix ?? "", step.no];
    case "choose":
      return [...own, step.text ?? "", ...step.options, ...step.no.map((n) => n ?? "")];
    case "sort":
      return [...own, step.text ?? "", ...step.bins, ...step.cards.flatMap((c) => [c.text, c.no])];
    case "build":
      return [...own, step.text ?? "", ...step.tiles, step.no];
    case "work":
      return [
        ...own,
        step.text,
        ...step.lines.flatMap((l) => [l.say, l.show, ...(l.wrong ?? []), ...(l.no ?? [])]),
      ];
    case "move":
      return [...own, step.no];
  }
};

/** Every way to put `use` of the tiles in a row. */
function* rows(n: number, use: number, so: number[] = []): Generator<number[]> {
  if (so.length === use) return yield so;
  for (let i = 0; i < n; i++) if (!so.includes(i)) yield* rows(n, use, [...so, i]);
}

function shapeErrors(step: Step): string[] {
  const out: string[] = [];
  const need = (ok: boolean, why: string) => ok || out.push(why);
  const distinct = (xs: string[]) => new Set(xs).size === xs.length;
  switch (step.do) {
    case "fill": {
      const rights = [step.right].flat();
      need(step.text.split("[]").length === 2, "the text needs exactly one []");
      need(step.tiles.length >= 2 && step.tiles.length <= 4, "2 to 4 tiles");
      need(distinct(step.tiles), "two tiles are the same");
      need(step.no.length === step.tiles.length, "one `no` for each tile");
      step.no.forEach((n, i) => need((n === null) === rights.includes(i), `no[${i}]`));
      need(rights.length === 1 || !!step.more, "several right tiles need `more`");
      break;
    }
    case "place": {
      const { words, after } = placesOf(step.text);
      need(after.length >= 1 && after.length <= 2, "one or two places");
      need(!after.includes(words.length - 1), "no place at the very end");
      break;
    }
    case "tap": {
      const pieces = piecesOf(step.text);
      need(pieces.filter((p) => p.right).length === 1, "exactly one thing to tap");
      need(pieces.length >= 2, "something else to tap");
      need((step.then === "fix") === (step.fix !== undefined), "`fix` goes with then: fix");
      break;
    }
    case "choose":
      need(step.options.length >= 2 && step.options.length <= 4, "2 to 4 options");
      need(distinct(step.options), "two options are the same");
      need(step.no.length === step.options.length, "one `no` for each option");
      step.no.forEach((n, i) => need((n === null) === (i === step.right), `no[${i}]`));
      break;
    case "sort":
      need(step.cards.length >= 3 && step.cards.length <= 6, "3 to 6 cards");
      need(distinct(step.cards.map((c) => c.text)), "two cards are the same");
      for (const bin of [0, 1])
        need(
          step.cards.some((c) => c.bin === bin),
          `tray ${bin} is empty`
        );
      break;
    case "build":
      need(step.use >= 2 && step.use <= step.tiles.length, "use");
      need(step.tiles.length <= 7, "at most 7 tiles");
      for (const a of step.also ?? []) need(a.length === step.use, "`also` is as long as `use`");
      break;
    case "work":
      need(
        step.lines.some((l) => l.wrong),
        "the student has to pick at least one line"
      );
      for (const l of step.lines) {
        need(
          (l.wrong?.length ?? 0) === (l.no?.length ?? 0),
          `one \`no\` for each wrong: ${l.show}`
        );
        need(!l.wrong?.includes(l.show), `a wrong line is the right one: ${l.show}`);
      }
      break;
    case "move": {
      const sc = step.scene;
      const inside = (v: number, [a, b]: readonly [number, number]) => v >= a && v <= b;
      if (sc.kind === "line")
        for (const [m, b] of [sc.from, sc.to]) {
          const end = b + m * (sc.run ?? 1);
          need(
            Number.isInteger(b) && Number.isInteger(end),
            "a line's handles stand on whole numbers"
          );
          need(inside(b, sc.y) && inside(end, sc.y), "a line's handles stay in the window");
        }
      if (sc.kind === "point" || sc.kind === "parabola")
        for (const p of [sc.from, ...(sc.kind === "point" ? sc.to : [sc.to])])
          need(p.every(Number.isInteger) && inside(p[0], sc.x) && inside(p[1], sc.y), `${p}`);
      if (sc.kind === "circle")
        need(
          inside(sc.to[0] + sc.to[2], sc.x) && inside(sc.to[1] + sc.to[2], sc.y),
          "the circle stays in the window"
        );
      if (sc.kind === "slice" || sc.kind === "bar")
        need(sc.to % sc.step === 0 && sc.from % sc.step === 0, "`to` is on a step");
      if (sc.kind === "ray" || sc.kind === "dots") need(inside(sc.to, sc.range), "in range");
      need(JSON.stringify("from" in sc ? sc.from : 0) !== JSON.stringify(sc.to), "it has to move");
      break;
    }
    case "try":
      need(step.q.choices.length === 4, "four choices");
      need(step.q.right >= 0 && step.q.right < 4, "right");
      break;
  }
  return out;
}

function mathErrors(step: GuidedStep): string[] {
  const out: string[] = [];
  const need = (ok: boolean, why: string) => ok || out.push(why);
  switch (step.do) {
    case "fill": {
      if (!step.at) break;
      const rights = [step.right].flat();
      step.tiles.forEach((t, i) => {
        const line = step.text.replace("[]", t);
        need(told(line, step.at) === rights.includes(i), `${line} is ${told(line, step.at)}`);
      });
      break;
    }
    case "choose": {
      if (!step.at) break;
      const values = step.options.map((o) => told(o, step.at));
      const right = values[step.right];
      if (typeof right === "number") {
        const asked = [step.text, step.ask, step.say]
          .flatMap((t) => linesOf(t ?? "").map((x) => amount(x, step.at!)))
          .find((v) => v !== null);
        need(asked != null && Math.abs(asked - right) < 1e-6, `asked ${asked}, right ${right}`);
      }
      values.forEach((v, i) =>
        need(
          i === step.right
            ? v === true || typeof v === "number"
            : v === false || (typeof v === "number" && v !== right),
          `${step.options[i]} is ${v}`
        )
      );
      break;
    }
    case "build": {
      if (!step.at) break;
      const say = (row: number[]) => row.map((i) => step.tiles[i]).join(" ");
      const answers = [Array.from({ length: step.use }, (_, i) => i), ...(step.also ?? [])].map(
        say
      );
      for (const a of answers) need(told(a, step.at) === true, `${a} is not true`);
      const sign = (i: number) => /^\$[-+=<>]\$$/.test(step.tiles[i]);
      for (const row of rows(step.tiles.length, step.use)) {
        // two amounts side by side with no sign between them are not a line anyone writes
        if (row.some((t, i) => i > 0 && sign(t) === sign(row[i - 1]))) continue;
        const line = say(row);
        if (told(line, step.at) === true && !answers.includes(line))
          out.push(`also right, and not listed: ${line} (${row})`);
      }
      break;
    }
    case "work": {
      const at = step.at ?? {};
      const start = step.at && told(step.text, at);
      need(start !== false, `the problem is not true: ${step.text}`);
      let amounts: number | null = typeof start === "number" ? start : null;
      for (const l of step.lines) {
        const v = told(l.show, at);
        // plain arithmetic has to be right even with no values given
        need(v !== false, `${l.show} is false`);
        if (!step.at) continue;
        if (typeof v === "number") {
          need(
            amounts === null || Math.abs(amounts - v) < 1e-6,
            `${l.show} is ${v}, not ${amounts}`
          );
          amounts ??= v;
        } else need(v === true, `${l.show} cannot be worked out`);
        for (const w of l.wrong ?? []) {
          const x = told(w, at);
          need(x === false || (typeof x === "number" && x !== v), `wrong line ${w} is ${x}`);
        }
      }
      break;
    }
  }
  return out;
}

const BRITISH =
  /\b(organis\w*|recognis\w*|realis(e|ed|es|ing)|colour\w*|favour\w*|behaviour\w*|centre\w*|metres?|litres?|practis\w*|neighbour\w*|labour\w*|honour\w*|grey|travelled|modelled|labelled|programme|maths)\b/i;

describe("the lessons as they are played", () => {
  it("has one for every skill and every grammar lesson, with names no two parts share", async () => {
    expect(IDS.filter((id) => !LESSONS.get(id)?.parts.length)).toEqual([]);
    for (const [id, l] of LESSONS) {
      const ids = l!.parts.map((p) => p.id);
      expect(new Set(ids).size, id).toBe(ids.length);
      for (const p of l!.parts) {
        expect(p.id).toMatch(/^[a-z0-9-]+$/);
        expect(p.steps.length, p.id).toBeGreaterThan(0);
      }
    }
    // a skill's own steps are written for it, beyond the questions at its end
    const bare = SKILLS72.filter((s) =>
      LESSONS.get(s.id)!.parts.every((p) => p.steps.every((x) => x.do === "try"))
    );
    expect(bare.map((s) => s.id)).toEqual([]);
  });

  it("teaches the ten grammar lessons' 46 rules, each where the list says", async () => {
    expect(GRAMMAR).toHaveLength(10);
    expect(GRAMMAR.flatMap((g) => g.rules)).toHaveLength(46);
    for (const g of GRAMMAR) {
      expect(isGrammarId(g.id)).toBe(true);
      expect((await grammarParts(g.id)).map((p) => p.id)).toEqual(g.rules);
      expect(g.rules.every((r) => lessonOfRule(r) === g.id)).toBe(true);
      expect(skill72(g.quizSkill)?.section).toBe("Reading and Writing");
    }
    const all = new Set(GRAMMAR.flatMap((g) => g.rules));
    for (const [skill, rules] of Object.entries(RULES_OF)) {
      expect(skill72(skill)?.id).toBe(skill);
      expect(rules.filter((r) => !all.has(r))).toEqual([]);
    }
  });

  it("is about five minutes: no lesson runs past twenty steps", () => {
    const long = [...LESSONS.values()].filter(
      (l) => l!.parts.reduce((n, p) => n + p.steps.length, 0) > 20
    );
    expect(long.map((l) => l!.id)).toEqual([]);
  });
});

describe("the steps", () => {
  it("are well made", () => {
    const bad = [...PARTS.values()].flatMap((p) =>
      p.steps.flatMap((x, i) => shapeErrors(x).map((e) => `${p.id}:${i} ${e}`))
    );
    expect(bad).toEqual([]);
  });

  it("have math that is right where it says right, and wrong where it says wrong", () => {
    const bad = GUIDED.flatMap(({ at, step }) => mathErrors(step).map((e) => `${at} ${e}`));
    expect(bad).toEqual([]);
  });

  it("say it in few and plain words", () => {
    const bad = GUIDED.flatMap(({ at, step }) => {
      const out: string[] = [];
      const long = (t: string | undefined, max: number, what: string) => {
        const n = plainOf(t ?? "").replace(/\\text|[\\{}]/g, "").length;
        if (n > max) out.push(`${at} ${what} is ${n} long, over ${max}`);
      };
      long(step.say, 105, "say");
      long(step.ask, 110, "ask");
      long(step.why, 150, "why");
      for (const t of textsOf(step)) {
        if (BRITISH.test(t)) out.push(`${at} British spelling: ${t}`);
        if (/\b(official|bluebook|college board)\b/i.test(t)) out.push(`${at} ${t}`);
        if ((t.match(/\*\*/g) ?? []).length % 2) out.push(`${at} unclosed **: ${t}`);
        if (/[\u2018\u2019\u201c\u201d]/.test(t)) out.push(`${at} curly quotes: ${t}`);
        // a dash is a mark the grammar lessons teach, and nothing else
        if (/[\u2013\u2014]/.test(t) && !/^g\d/.test(at)) out.push(`${at} long dash: ${t}`);
      }
      return out;
    });
    expect(bad).toEqual([]);
  });

  it("draw every line of math", () => {
    const bad: string[] = [];
    for (const { at, step } of GUIDED)
      for (const t of textsOf(step)) {
        if ((t.match(/\$/g) ?? []).length % 2) bad.push(`${at} odd number of $: ${t}`);
        for (const [, tex] of t.matchAll(/\$([^$]+)\$/g))
          try {
            katex.renderToString(tex, { throwOnError: true });
          } catch (e) {
            bad.push(`${at} ${(e as Error).message}: ${tex}`);
          }
      }
    expect(bad).toEqual([]);
  });
});
