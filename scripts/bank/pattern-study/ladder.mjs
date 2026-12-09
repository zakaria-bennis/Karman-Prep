// Pattern study (2026-11-29), edit ladder: measurement of where a blind judge starts to detect written
// items. Test material only; everything stays in the scratch folder.
//   split:   node ladder.mjs split <rung-dir>   -> <rung-dir>/a and /b, each with 5 parents + written.jsonl
// All-real control: an empty written.jsonl and `node partd.mjs mix <dump> <dir> <skill> --k 0`.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const [cmd, ...a] = process.argv.slice(2);
const rd = (f) =>
  readFileSync(f, "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));

if (cmd === "split") {
  const [dir] = a;
  const P = rd(join(dir, "parents.jsonl"));
  const I = rd(join(dir, "items.jsonl"));
  for (const [half, idx] of [
    ["a", [0, 2, 4, 6, 8]],
    ["b", [1, 3, 5, 7, 9]],
  ]) {
    const d = join(dir, half);
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, "parents.jsonl"), idx.map((i) => JSON.stringify(P[i])).join("\n") + "\n");
    const w = idx.map((i) => I.find((x) => x.parent === i + 1)).filter(Boolean);
    writeFileSync(
      join(d, "written.jsonl"),
      w
        .map((x) => {
          const { solution, edit_note, parent, rung, fixed, ...q } = x;
          (void solution, edit_note, parent, rung, fixed);
          return JSON.stringify(q);
        })
        .join("\n") + "\n"
    );
    console.log(`${half}: ${w.length} written`);
  }
}
