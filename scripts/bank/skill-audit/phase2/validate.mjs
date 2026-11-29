import { readFileSync, readdirSync, existsSync } from "node:fs";
const D = process.argv[2];
const idx = JSON.parse(readFileSync(D + "/dbatches/index.json", "utf8"));
const ok = [],
  bad = [],
  todo = [];
for (const b of idx) {
  const vf = D + "/dverdicts/" + b.name + ".jsonl";
  if (!existsSync(vf)) {
    todo.push(b.name);
    continue;
  }
  const want = readFileSync(D + "/dbatches/" + b.name + ".jsonl", "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l).id);
  let got = [];
  try {
    got = readFileSync(vf, "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));
  } catch {
    bad.push(b.name + " (unparseable)");
    continue;
  }
  const gi = got.map((v) => v.id);
  const miss = want.filter((i) => !gi.includes(i));
  if (miss.length || got.some((v) => !v.skill)) bad.push(`${b.name} (missing ${miss.length})`);
  else ok.push(b.name);
}
console.log({ ok: ok.length, bad, todo: todo.length });
