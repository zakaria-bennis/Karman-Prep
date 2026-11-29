import { readFileSync, readdirSync } from "node:fs";
const D = process.argv[2];
const load = (dir) => {
  const m = new Map();
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".jsonl")))
    for (const l of readFileSync(dir + "/" + f, "utf8")
      .trim()
      .split("\n")) {
      try {
        const v = JSON.parse(l);
        m.set(v.id, v);
      } catch {}
    }
  return m;
};
const full = load(D + "/verdicts-90");
const card = load(D + "/dverdicts");
const cur = new Map(
  readFileSync(D + "/questions.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((l) => {
      const q = JSON.parse(l);
      return [q.id, q.current_skill];
    })
);
let n = 0,
  a = 0,
  out = 0,
  cm = 0,
  fm = 0;
const dis = [];
for (const [id, v] of card) {
  if (v.skill === "outside") out++;
  if (v.skill !== cur.get(id)) cm++;
  const f = full.get(id);
  if (!f) continue;
  n++;
  if (f.skill !== cur.get(id)) fm++;
  if (f.skill === v.skill) a++;
  else dis.push(`${cur.get(id)} | full=${f.skill} card=${v.skill}`);
}
console.log({
  card_verdicts: card.size,
  outside: out,
  card_moves: cm,
  overlap_with_full: n,
  agree: a,
  full_moves_in_overlap: fm,
});
console.log(dis.join("\n"));
