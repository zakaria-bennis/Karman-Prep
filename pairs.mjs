// pairs.mjs ALL RESULT   Sets old and new side by side and writes down what is wrong, and what was already wrong.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const [ALL, OUT] = process.argv.slice(2);
mkdirSync(`${OUT}/pairs`, { recursive: true }); mkdirSync(`${OUT}/only-new`, { recursive: true }); mkdirSync(`${OUT}/bridge`, { recursive: true });
const read = (f, or) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return or; } };
const md = ["# The launch walk", ""];
const cell = (v) => String(v ?? "").replaceAll("|", "/").replaceAll("\n", " ").slice(0, 220);
const table = (head, rows) => rows.length ? [`| ${head.join(" | ")} |`, `|${head.map(() => " --- ").join("|")}|`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`), ""] : ["None.", ""];

const faultsOf = (r) => [
  r.failed && `did not open: ${r.failed}`, r.status >= 400 && !/no-such-page/.test(r.at) && `answered ${r.status}`,
  r.sideways > 1 && `scrolls sideways by ${r.sideways}px`, ...(r.words ?? []).map((w) => `says "${w.trim()}"`), ...(r.pictures ?? []).map((p) => `picture missing: ${p}`),
  ...(r.errors ?? []), ...(r.bad ?? []).filter((b) => !(/no-such-page/.test(r.at ?? "") && /no-such-page/.test(b))), ...(r.outside ?? []).map((h) => `reached ${h}`), r.noPicture && `no picture: ${r.noPicture}`,
].filter(Boolean);
const plain = (s) => s.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "ID").replace(/\d+/g, "#");
const pressFaults = (r) => [/^(NOTHING|COULD NOT|STOPPED)/.test(r.did) && r.did, ...(r.errors ?? []), ...(r.bad ?? []), ...(r.words ?? []).map((w) => `says "${w.trim()}"`), r.sideways && `scrolls sideways by ${r.sideways}px`].filter(Boolean);
/** Server faults, one line each, counted. */
const serverOf = (dir) => {
  if (!existsSync(`${dir}/server.log`)) return new Map();
  const out = new Map();
  for (const l of readFileSync(`${dir}/server.log`, "utf8").replace(/\x1b\[[0-9;]*m/g, "").split("\n"))
    if (/⨯|\bError\b|does not exist|schema cache|violates|could not be read|permission denied/i.test(l) && !/clerk/i.test(l)) { const k = plain(l.trim()).slice(0, 200); out.set(k, (out.get(k) ?? 0) + 1); }
  return out;
};

for (const who of ["visitor", "student", "others"]) {
  const dir = (side) => `${ALL}/${who}-${side}`;
  const old = read(`${dir("old")}/log.json`, []), oldPress = read(`${dir("old")}/buttons.json`, []);
  const wasLook = new Set(old.flatMap((r) => faultsOf(r).map((f) => `${r.name}|${plain(f)}`)));
  const wasPress = new Set(oldPress.flatMap((r) => pressFaults(r).map((f) => `${r.label}|${plain(f)}`)));
  const wasServer = serverOf(dir("old"));
  for (const side of ["new", "bridge"]) {
    if (!existsSync(dir(side))) { if (who !== "visitor" || side === "new") md.push(`## ${who}, ${side}: NO RESULT`, ""); continue; }
    const now = read(`${dir(side)}/log.json`, []), press = read(`${dir(side)}/buttons.json`, []), play = read(`${dir(side)}/played.json`, []);
    const commit = existsSync(`${dir(side)}/commit.txt`) ? readFileSync(`${dir(side)}/commit.txt`, "utf8").trim().replace(/\n/g, ", database changes: ") : "?";
    md.push(`## ${who}, ${side === "bridge" ? "the old site on the new database" : "the new site"}`, "", `Commit: ${commit}. ${now.length} looks (old: ${old.length}), ${press.length} controls (old: ${oldPress.length}).`, "");
    const looks = new Map();
    for (const r of now) for (const f of faultsOf(r)) { const k = `${r.name}|${f}`; const at = looks.get(k) ?? { name: r.name, f, kinds: [], was: wasLook.has(`${r.name}|${plain(f)}`) }; at.kinds.push(r.kind); looks.set(k, at); }
    md.push("### Faults on a screen that the old site does not have", "", ...table(["Screen", "Fault", "Seen on"], [...looks.values()].filter((x) => !x.was).map((x) => [x.name, x.f, x.kinds.join(", ")])));
    if (side === "new") md.push("### Faults the old site has too", "", ...table(["Screen", "Fault", "Seen on"], [...looks.values()].filter((x) => x.was).map((x) => [x.name, x.f, x.kinds.length])));
    const p = press.flatMap((r) => pressFaults(r).map((f) => [r.name, r.kind, r.label, f, r.under ?? "", wasPress.has(`${r.label}|${plain(f)}`) ? "yes" : "no"]));
    md.push("### Buttons", "", ...table(["Screen", "Size", "Button", "Fault", "Under", "Old site too"], p.filter((x) => side === "new" || x[5] === "no").slice(0, 150)));
    if (play.length) md.push("### A set played to its end", "", ...table(["Size", "Result", "Errors", "Mistake Log then"], play.map((r) => [r.kind, r.done ? "to the end" : `STOPPED: ${r.stopped}`, [...(r.errors ?? []), ...(r.bad ?? [])].join("; "), r.mistakes])));
    md.push("### Server faults that the old site does not have", "", ...table(["Times", "Line"], [...serverOf(dir(side))].filter(([k]) => !wasServer.has(k)).slice(0, 60).map(([k, n]) => [n, k])));
    // pictures
    if (!existsSync(`${dir(side)}/shots`)) continue;
    const before = new Set(existsSync(`${dir("old")}/shots`) ? readdirSync(`${dir("old")}/shots`) : []);
    const diffs = []; let fresh = 0;
    for (const f of readdirSync(`${dir(side)}/shots`)) {
      const b = `${dir(side)}/shots/${f}`;
      if (!before.has(f)) { fresh++; if (side === "new") cpSync(b, `${OUT}/only-new/${who}__${f}`); continue; }
      const a = `${dir("old")}/shots/${f}`;
      try {
        const small = (x) => sharp(x).resize(240, 240, { fit: "fill" }).blur(1).removeAlpha().raw().toBuffer();
        const [x, y] = await Promise.all([small(a), small(b)]);
        let far = 0; for (let i = 0; i < x.length; i += 3) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 60) far++;
        const share = (far * 300) / x.length; diffs.push([f, share]);
        if (side === "bridge" ? share > 12 : share > 1.5) {
          const { width, height } = await sharp(b).metadata();
          const left = await sharp(a).resize(width, height, { fit: "contain", position: "top" }).toBuffer();
          await sharp({ create: { width: width * 2 + 24, height, channels: 3, background: "#ff00aa" } }).composite([{ input: left, left: 0, top: 0 }, { input: b, left: width + 24, top: 0 }]).jpeg({ quality: 78 }).toFile(`${OUT}/${side === "bridge" ? "bridge" : "pairs"}/${who}__${f}`);
        }
      } catch (e) { md.push(`- ${f}: ${e.message}`); }
    }
    const top = diffs.filter(([, d]) => d > (side === "bridge" ? 12 : 1.5)).sort((m, n) => n[1] - m[1]);
    md.push("### Pictures", "", `${diffs.length} screens compared, ${top.length} look different, ${fresh} have no old picture.`, "", ...table(["Picture", "Changed"], top.slice(0, 40).map(([f, d]) => [f, `${d.toFixed(0)}%`])));
  }
}
writeFileSync(`${OUT}/summary.md`, md.join("\n")); console.log(md.slice(0, 6).join("\n"));
