// The old question tools speak to a person: no field names, file paths or words from the code on their screens.
// Comments and the code itself may use them; only what is drawn is read here.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory()
      ? files(join(dir, f.name))
      : /\.tsx$/.test(f.name) && !/\.test\./.test(f.name)
        ? [join(dir, f.name)]
        : []
  );

const NAMES =
  /^(title|label|say|yes|helper|summary|hint|placeholder|empty|caption|alt|aria-label|message|text|ariaLabel)$/;

/** What a file draws: the text between its tags, and the words given to a label, a title or a message. */
function drawn(path: string): string[] {
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), 99, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const words = (n: ts.Node) => {
    if (ts.isJsxText(n)) out.push(n.text);
    if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n))
      out.push(n.text);
    // nor is an address, a style or a key
    if (ts.isJsxAttribute(n) && !NAMES.test(n.name.getText())) return;
    // a word a value is compared with is not drawn
    if (ts.isBinaryExpression(n) && /Equals/.test(ts.SyntaxKind[n.operatorToken.kind])) return;
    n.forEachChild(words);
  };
  const walk = (n: ts.Node): void => {
    // a column's name, as the file itself must say it
    if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === "code") return;
    if (ts.isJsxText(n)) out.push(n.text);
    else if ((ts.isJsxAttribute(n) || ts.isPropertyAssignment(n)) && NAMES.test(n.name.getText()))
      return n.initializer && words(n.initializer);
    else if (ts.isCallExpression(n) && n.expression.getText() === "confirm")
      return n.arguments.forEach(words);
    n.forEachChild(walk);
  };
  walk(source);
  return out.map((w) => w.replace(/\s+/g, " ").trim()).filter(Boolean);
}

const RAW =
  /adjudicator|^(id|pdf|skill|domain|level|assets|file|page|figure):$|\bJSON directly|markdown|[Ll]ineage|stored statuses|paid PDF|^Findings$|curriculum node|\bslug|needs[-_]review|Distinct codes|multi-vote|\bLLM\b|[Dd]eterministic|scripts\/|\.mjs|R2\b|KaTeX|taxonomy|recovery bin|snapshot|correct_answer|source_pdf|content_hash|GitHub|[Tt]riage|ingest|Modify|[Uu]pload (a PDF|one from)|DELETED|see console|row not found|\/admin\/|\S ?[—–] ?\S|[a-z]!/;

const SCREENS = [
  "app/admin/questions",
  "app/admin/jobs",
  "app/admin/pdf-pipeline",
  "components/admin",
];

it.each(SCREENS.flatMap((d) => files(`src/${d}`)))(
  "%s has no word from the code on its screen",
  (path) => {
    expect(drawn(path).filter((w) => RAW.test(w))).toEqual([]);
  }
);
