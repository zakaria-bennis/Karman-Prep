// Whether a summary a model wrote may go in front of a tutor (./status-ai.ts): the status's shape, and no
// score, percent or count that the facts and the notes do not hold. Pure, tested (status-check.test.ts).

/** Numbers that belong to the mathematics being taught, not to the student: 100 as a starting value, 180 or
 *  360 degrees, 1.12 as a multiplier. Said of the student ("90 percent", "3 of 10") they are checked. */
const TAUGHT = new Set(["0", "1", "2", "3", "30", "45", "60", "90", "100", "180", "360"]);

const ONES =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " "
  );
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const WORD = `(?:${[...TENS, ...ONES].sort((a, b) => b.length - a.length).join("|")})`;
const SPOKEN = new RegExp(
  `\\b${WORD}(?:[ -]${WORD})*(?: hundred(?:(?: and)? ${WORD}(?:[ -]${WORD})*)?)?\\b`,
  "gi"
);

/** What a number said aloud can mean: "eighty" is 80, "six fifty" 650, "thirteen ninety" 1390, "six hundred
 *  and fifty" 650. Said in a row ("four five") each also stands alone. */
function spoken(words: string): string[] {
  const small = (part: string): number[] => {
    const out: number[] = [];
    for (const w of part.split(/[ -]/)) {
      const ten = TENS.indexOf(w);
      const one = ONES.indexOf(w);
      if (ten >= 0) out.push((ten + 2) * 10);
      else if (one > 0 && one < 10 && out.length && out.at(-1)! >= 20 && out.at(-1)! % 10 === 0)
        out.push(out.pop()! + one);
      else if (one >= 0) out.push(one);
    }
    return out;
  };
  const [head, tail] = words.toLowerCase().split(/ hundred(?: and)? ?/);
  const a = small(head);
  if (tail !== undefined) return [String(a.at(-1)! * 100 + (small(tail)[0] ?? 0))];
  return [
    ...a.map(String),
    ...a
      .slice(1)
      .flatMap((n, i) => (n >= 10 && a[i] > 0 && a[i] < 20 ? [String(a[i] * 100 + n)] : [])),
  ];
}

const written = (text: string) =>
  text.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? [];

/** Counts and shares said of the student, in figures or words: "90 percent", "4 of the last 10". */
const NUM = `(?:\\d+(?:\\.\\d+)?|${WORD}(?:[ -]${WORD})?)`;
const MEASURE = new RegExp(
  `\\b(${NUM})(?: ?%|[ -]percent\\b| points?\\b| questions?\\b)|\\b(${NUM}) (?:out )?of (?:the (?:last |first )?)?(${NUM})\\b`,
  "gi"
);

export function holds(summary: string, known: string): boolean {
  const paragraphs = summary.split(/\n\s*\n/).filter((p) => p.trim());
  const words = summary.split(/\s+/).length;
  if (paragraphs.length < 2 || paragraphs.length > 5) return false;
  if (words < 90 || words > 340) return false;
  // a heading, a bullet or a sign-off is not a summary
  if (/^(#|[-*•]\s|Session |Next Steps|Best regards|Dear |Hi )/m.test(summary)) return false;
  const have = new Set([...written(known), ...(known.match(SPOKEN) ?? []).flatMap(spoken)]);
  if (!written(summary).every((n) => have.has(n) || TAUGHT.has(n) || /^[01]\.\d+$/.test(n)))
    return false;
  const measured = [...summary.matchAll(MEASURE)].flatMap((m) =>
    m.slice(1).filter((n): n is string => !!n)
  );
  return measured.every((n) =>
    /^\d/.test(n)
      ? have.has(n)
      : // "one question" and "one of the three" are ways of speaking
        /^(one|two|three)$/i.test(n) || spoken(n).some((v) => have.has(v))
  );
}
