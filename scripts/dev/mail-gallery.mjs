// Draws every email Karman can send (src/lib/mail/samples.ts) into a folder: <reader>-<name>.html each, and
// list.json with the words around them. Pictures and fonts are pointed at this checkout's public folder.
//   node scripts/dev/mail-gallery.mjs <folder> [base]
import { build } from "esbuild";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [out, base = pathToFileURL(resolve("public")).href] = process.argv.slice(2);
if (!out) throw new Error("usage: mail-gallery.mjs <folder> [base]");
mkdirSync(out, { recursive: true });
const bundle = resolve(out, ".mail.mjs");
await build({
  stdin: {
    contents: `export { SAMPLES } from "./src/lib/mail/samples"; export { drawMail } from "./src/lib/mail/mail";`,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: bundle,
  tsconfig: "tsconfig.json",
  logLevel: "error",
});
const { SAMPLES, drawMail } = await import(pathToFileURL(bundle).href);
rmSync(bundle);
const list = SAMPLES.map(({ mail, ...s }) => {
  const { subject, html, text } = drawMail(mail);
  const file = `${s.to}-${s.id}.html`;
  writeFileSync(
    join(out, file),
    html
      .replaceAll("https://karmanprep.com/mail", `${base}/mail`)
      .replaceAll("https://karmanprep.com/brand", `${base}/brand`)
  );
  return { ...s, file, subject, peek: mail.peek, text };
});
writeFileSync(join(out, "list.json"), JSON.stringify(list, null, 1));
console.log(list.length, "emails in", out);
