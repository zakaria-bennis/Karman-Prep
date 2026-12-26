/*
 * Structure-changed questions (orchestrator, 2026-12-04; proposal of 2026-12-03): a new question
 * recombines two practice-pool reals of the skill. A, the source (source_id), gives its numbers, topic
 * and level band; B, the frame donor (frame_from), gives the ask and data form it takes. Exactly one
 * change, never stacked:
 *   - inverse-ask: it asks the other way from A (A asks for degrees, it asks for radians), as B asks;
 *   - data-form:   a value given becomes an expression, or a quantity moves from given to asked, as in
 *                  B; it asks for the same thing as A;
 *   - step-order:  the same two steps as A in B's order; it asks for the same thing as A.
 * A frame that no real question uses reads as made (batch b4, 2026-12-02), so the frame must be
 * attested by B. This code check confirms what code can see: A and B are distinct practice originals
 * of the skill, one known change, no figure, and the new question asks for what B asks for (and, by
 * change type, for what A asks or the other way). Whether the wording copies B is the similarity
 * grader's call (it fails a near-copy of B). Pure.
 */

export const CHANGES = ["inverse-ask", "data-form", "step-order"] as const;
export type Change = (typeof CHANGES)[number];

export type FrameReal = {
  id: string;
  pool?: string | null;
  origin?: string | null;
  skill72?: string | string[] | null;
  question_text: string;
};

export type FrameDraft = {
  slot?: string;
  source?: string | null;
  frame_from?: string | null;
  change?: string | null;
  question_text: string;
  figure_spec?: unknown;
  figure_table_data?: unknown;
};

/** What a question asks for, from its question clause: a trig value, degrees, radians, a coordinate,
 *  a constant, or "unknown" when none of these can be read. */
export function askOf(text: string): string {
  const plain = text
    .replace(/<[^>]+>/g, " ")
    .replace(/\\[a-zA-Z]+/g, (m) => ` ${m.slice(1)} `)
    .replace(/[{}$\\]/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
  const sentences = plain.split(/(?<=[.?])\s+/).filter(Boolean);
  const sentence = [...sentences].reverse().find((s) => s.includes("?")) ?? sentences.at(-1) ?? "";
  const at = Math.max(sentence.lastIndexOf("what "), sentence.lastIndexOf("which "));
  const clause = at >= 0 ? sentence.slice(at) : sentence;
  if (/\b(sin|cos|tan)\b|\b(sine|cosine|tangent)\b/.test(clause)) return "trig";
  if (/degree/.test(clause)) return "degrees";
  if (/radian/.test(clause)) return "radians";
  if (/coordinate/.test(clause)) return "coordinate";
  if (/value of [a-z]\b/.test(clause))
    return /coordinate/.test(sentence) ? "coordinate" : "constant";
  return "unknown";
}

const hasSkill = (r: FrameReal, skill: string) =>
  Array.isArray(r.skill72) ? r.skill72.includes(skill) : r.skill72 === skill;

/** Why a structure-changed draft fails the code check; empty when it passes. */
export function frameProblems(
  d: FrameDraft,
  skill: string,
  reals: ReadonlyMap<string, FrameReal>
): string[] {
  const why: string[] = [];
  if (!d.frame_from) return ["no frame_from"];
  if (!d.source) return ["no source"];
  if (d.source === d.frame_from) why.push("frame_from is the source itself");
  if (!CHANGES.includes(d.change as Change))
    why.push(`change must be one of ${CHANGES.join(", ")}`);
  if (d.figure_spec != null || d.figure_table_data != null) why.push("a figure or table");
  const a = reals.get(d.source);
  const b = reals.get(d.frame_from);
  for (const [name, r, id] of [
    ["source", a, d.source],
    ["frame_from", b, d.frame_from],
  ] as const) {
    if (!r) why.push(`${name} ${id} not found`);
    else if (r.origin !== "original" || r.pool !== "practice")
      why.push(`${name} ${id} is not a practice original`);
    else if (!hasSkill(r, skill)) why.push(`${name} ${id} is not tagged ${skill}`);
  }
  if (!a || !b) return why;
  const ours = askOf(d.question_text);
  const askA = askOf(a.question_text);
  const askB = askOf(b.question_text);
  if (ours === "unknown") why.push("its ask cannot be read");
  else if (ours !== askB) why.push(`it asks for ${ours}, but frame_from asks for ${askB}`);
  if (d.change === "inverse-ask" && askA === askB)
    why.push(`inverse-ask needs frame_from to ask differently from the source (both ${askA})`);
  if ((d.change === "data-form" || d.change === "step-order") && askA !== askB)
    why.push(`${d.change} keeps the source's ask (${askA}), but frame_from asks for ${askB}`);
  return why;
}
