// Explanations are read for clarity (founder, 2026-12-23): each sentence names what it talks about, in
// full sentences, with the exact term. Vague words fail here before anybody has to read them.
import { expect, it } from "vitest";
import { LESSONS } from "./content";
import type { Lesson, Piece } from "./types";

const VAGUE =
  /\b(it|it's|its|thing|things|stuff|something like|kind of|sort of|a lot|get there|goes with|what's left)\b/i;
const PRONOUN_START =
  /(^|[.?!]”? )(This|That|These|Those|They|He|She) (is|are|was|were|means|makes|gives|tells|does|has)\b/;

const quoted = /“[^”]*”/g;
const said = (l: Lesson) =>
  [
    ...Object.values(l.wrong).map((w) => w.say),
    ...l.stops.map((s) => s.say),
    l.next,
    ...(l.calculator ?? []).map((c) => c.why),
  ].map((t) => t.replace(/\{[123]:([^}]+)\}/g, "$1"));
const all = Object.values(LESSONS).flatMap((l) => (l.twin ? [l, l.twin] : [l]));

it.each(all.flatMap((l) => said(l).map((text) => [l.sample.title, text] as const)))(
  "%s names what it talks about: %s",
  (_, text) => {
    const ours = text.replace(quoted, "“…”");
    expect(ours).not.toMatch(VAGUE);
    expect(ours).not.toMatch(PRONOUN_START);
  }
);

it("reads in full sentences, neither clipped nor endless", () => {
  for (const l of all) {
    const words = said(l)
      .flatMap((t) => t.split(/(?<=[.?!]”?)\s+(?=[A-Z“])/))
      .map((sentence) => sentence.split(/\s+/).length);
    expect(Math.max(...words)).toBeLessThanOrEqual(42);
    // a line of math already says half of what its reason would
    const least = l.stops.some((s) => s.math) ? 10 : 14;
    expect(words.reduce((a, b) => a + b, 0) / words.length).toBeGreaterThanOrEqual(least);
  }
});

const joined = (pieces: Piece[]) => pieces.map((p) => ("t" in p ? p.t : "______")).join("");

it("colors pieces of the very question that was asked", () => {
  for (const l of all) {
    const { sample, stem, choices, second } = l;
    if (stem) expect(joined([...stem, ...(l.ask ?? [])])).toBe(sample.text);
    if (choices) expect(Object.values(choices).map(joined)).toEqual(sample.choices);
    if (choices && l.passage && !l.notes)
      expect(l.passage.map(joined).join(" ")).toBe(
        [sample.extra?.passage_intro, sample.extra?.passage_a ?? sample.extra?.passage]
          .filter(Boolean)
          .join(" ")
          .replace(/<\/?u>/g, "")
      );
    if (second) expect(second.map(joined).join("\n\n")).toBe(sample.extra?.passage_b);
    const names = [
      ...(l.passage ?? []),
      ...(second ?? []),
      stem ?? [],
      ...Object.values(choices ?? {}),
    ]
      .flat()
      .flatMap((p) => ("id" in p && p.id ? [p.id] : []));
    const used = [...l.stops, ...Object.values(l.wrong).map((w) => w.at), ...(l.calculator ?? [])];
    for (const at of used)
      for (const id of Object.keys(at?.tint ?? {})) expect(names).toContain(id);
  }
});
