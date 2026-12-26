// Prints a filled writer or checker prompt: node scripts/bank/explanations/prompt.mjs write|check <skill> <batch>
// Batches, proposals and checks hold real question text, so they live outside this public repository
// (KARMAN_BANK_DATA); the prompt names them by absolute path through {DATA}.
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const [kind, skill, batch] = process.argv.slice(2);
const n = JSON.parse(
  readFileSync(join(DATA, ".work", skill, `${batch}.solve.json`), "utf8")
).length;
const file = kind === "write" ? "_writer-prompt.md" : "_checker-prompt.md";
const text = readFileSync(`scripts/bank/explanations/cards/${file}`, "utf8")
  .replaceAll("{DATA}", DATA)
  .replaceAll("{SKILL}", skill)
  .replaceAll("{BATCH}", batch)
  .replaceAll("{N}", String(n));
process.stdout.write(text);
// Also saved to <DATA>/.work/<skill>/<batch>.<kind>.prompt.md, so a subagent can be told to read it.
writeFileSync(join(DATA, ".work", skill, `${batch}.${kind}.prompt.md`), text);
