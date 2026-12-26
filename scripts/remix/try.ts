#!/usr/bin/env tsx
/*
 * Tries the remix on made-up questions with no API call: it prints what the writer, the solver and the
 * judge would be told, and runs the code checks on what someone wrote back.
 *
 *   npx tsx scripts/remix/try.ts write <source.json>              the writer's whole prompt
 *   npx tsx scripts/remix/try.ts check <source.json> <draft.json> the code checks
 *   npx tsx scripts/remix/try.ts solve <source.json> <draft.json> the solver's whole prompt (no key in it)
 *   npx tsx scripts/remix/try.ts judge <source.json> <draft.json> the judge's whole prompt
 */
import { readFileSync } from "node:fs";
import { z } from "zod";
import type { RemixSource } from "@/lib/remix/brief";
import { PLAIN } from "@/lib/remix/aim";
import { checkRemix } from "@/lib/remix/check";
import { blindSolve, remixDraft, sideBySide } from "@/lib/remix/draft";
import { makeRemix, type RemixAsk } from "@/lib/remix/make";
import { JUDGE, SOLVER } from "@/lib/remix/prompt";

const [what, sourceFile, draftFile] = process.argv.slice(2);
const read = (f: string) => JSON.parse(readFileSync(f, "utf8")) as unknown;

async function main() {
  const source = read(sourceFile) as RemixSource;
  const draft = draftFile ? remixDraft.parse(read(draftFile)) : null;
  if (what === "check" && draft) {
    const c = checkRemix(source, draft);
    console.log(c.ok ? "PASS" : c.faults.map((f) => `- ${f}`).join("\n"));
    return;
  }
  const show = (system: string, schema: z.ZodType, text: string) =>
    console.log(
      `${system}\n\nAnswer with JSON only, in this form:\n${JSON.stringify(z.toJSONSchema(schema))}\n\n=====\n\n${text}`
    );
  const ask: RemixAsk = {
    write: async ({ text }, system) => {
      if (what === "write") show(system, remixDraft, text);
      return what === "write" ? null : draft;
    },
    solve: async ({ text }) => {
      if (what === "solve") show(SOLVER, blindSolve, text);
      return null;
    },
    judge: async ({ text }) => {
      if (what === "judge") show(JUDGE, sideBySide, text);
      return null;
    },
  };
  await makeRemix(source, PLAIN, ask);
}
void main();
