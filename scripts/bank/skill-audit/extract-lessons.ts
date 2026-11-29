// Skill audit, phase 1 (2026-11-29): prints each of the 72 skills with the parts of its lesson that say
// what it teaches (tests, spot, idea, rules, strategy name, trap names, example titles). Reads files only.
// Usage: npx tsx scripts/bank/skill-audit/extract-lessons.ts > out.json
import { SKILLS72 } from "../../../src/lib/skills/ids72";

async function main() {
  const out = [];
  for (const s of SKILLS72) {
    const mod = await import(`../../../src/lib/lessons/skills/${s.id}.ts`);
    const l = mod.default;
    out.push({
      id: s.id,
      section: s.section,
      domain: s.domain,
      name: s.name,
      tests: s.tests,
      lessonTests: l.tests,
      spot: l.spot,
      idea: l.idea,
      rules: l.rules,
      strategy: l.strategy?.name,
      traps: (l.traps ?? []).map((t: { name: string; text: string }) => `${t.name}: ${t.text}`),
      examples: (l.examples ?? []).map(
        (e: { title: string; problem: string }) => `${e.title}: ${e.problem.slice(0, 160)}`
      ),
    });
  }
  console.log(JSON.stringify(out, null, 1));
}
main();
