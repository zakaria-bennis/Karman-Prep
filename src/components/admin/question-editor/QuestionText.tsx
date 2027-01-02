// A question's words as the editor shows them: a table typed in them as lines and bars is drawn as the table it is.
import MathText from "@/components/learn/MathText";

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
const isRow = (line: string | undefined) => !!line?.trim().startsWith("|");
const isRule = (line: string | undefined) => /^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/.test(line ?? "");

/** The words in order, each run of text or table on its own. A table is a row, a rule of dashes, and the rows after. */
export function partsOf(text: string): (string | string[][])[] {
  const lines = text.split("\n");
  const parts: (string | string[][])[] = [];
  let words: string[] = [];
  const close = () => {
    if (words.some((l) => l.trim())) parts.push(words.join("\n").trim());
    words = [];
  };
  for (let i = 0; i < lines.length; i++) {
    if (!isRow(lines[i]) || !isRule(lines[i + 1])) {
      words.push(lines[i]);
      continue;
    }
    close();
    const rows = [cells(lines[i])];
    for (i += 2; isRow(lines[i]); i++) rows.push(cells(lines[i]));
    i--;
    parts.push(rows);
  }
  close();
  return parts;
}

const CELL = "border border-[color:var(--line)] px-3 py-1 text-left";

export function QuestionText({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-sm font-medium leading-relaxed text-[color:var(--ink)]">
      {partsOf(text).map((part, i) =>
        typeof part === "string" ? (
          <p key={i} className="whitespace-pre-wrap">
            <MathText text={part} />
          </p>
        ) : (
          <div key={i} className="overflow-x-auto">
            <table className="border-collapse">
              <thead>
                <tr>
                  {part[0].map((c, k) => (
                    <th key={k} scope="col" className={CELL}>
                      <MathText text={c} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {part.slice(1).map((row, r) => (
                  <tr key={r}>
                    {row.map((c, k) => (
                      <td key={k} className={CELL}>
                        <MathText text={c} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
