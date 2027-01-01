/*
 * What of a score report may be seen by a model. Nobody's name, school, address, birthday or number may leave
 * Karman, so this does not look for what to hide: it knows the words a score report is made of, and every
 * other word on the page is covered. A name nobody thought of is covered too. Pure.
 */

/** The words of a score report itself, and nothing that could be anybody's. */
const REPORT_WORDS = new Set(
  `a about above across advanced algebra all an analysis and are as at average based be below benchmark benchmarks
  between board by can career choice college collegeboard.org compare compared conventions convey could craft data date
  did difference digital do each english estimate evidence evidence-based expected expression for from
  geometry grade graders group had has have high higher how ideas if in information is it know knowledge learn
  level likely list lowest highest made math mathematics may mean means measure met might months more most much national nationally
  nearly next not number of on or other out over page paper percent percentage percentile percentiles performance
  possible practice predict problem problem-solving psat psat/nmsqt question questions range ranges reading
  ready report represent representative result results sample sat scale score scored scores section sections see seniors
  send sent skills solving standard state structure student students superscore taken test tested tests than that the
  their them these they this time to took total trigonometry true typical understand understanding up us use used user
  view was were what when where which who will with words would writing year you your
  january february march april june july august september october november december
  jan feb mar apr jun jul aug sep sept oct nov dec`
    .split(/\s+/)
    .filter(Boolean)
);

const bare = (word: string) =>
  word
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‐-―]/g, "-")
    .replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "")
    .replace(/['’]s$/, "");

/** The single words of a person's names. */
export const nameWords = (names: readonly (string | null)[]): Set<string> =>
  new Set(names.flatMap((n) => (n ?? "").split(/[\s-]+/).map(bare)).filter((w) => w.length > 1));

/** A line that gives a number of somebody's: a birthday, a telephone, an account. */
const THEIRS = /birth|\bdob\b|regist|phone|\bid\b|zip|address|\d{3}\D{0,3}\d{3}\D{0,2}\d{4}\b/i;

/** For each word of one line, whether it is covered. `names`: the student's own, covered whatever they spell. */
export function coveredIn(
  line: readonly string[],
  names: ReadonlySet<string>,
  year: number
): boolean[] {
  const theirs = THEIRS.test(line.join(" "));
  return line.map((word) => {
    const w = bare(word);
    if (!w) return false;
    if (/\d/.test(w)) {
      if (theirs || /\p{L}{3,}/u.test(w) || /\d{5,}/.test(w) || w.replace(/\D/g, "").length > 8)
        return true;
      // the year of a birthday: nobody takes the SAT under ten
      return (w.match(/\d{4}/g) ?? []).some((n) => Number(n) > 1900 && Number(n) <= year - 9);
    }
    return names.has(w) || w.split("-").some((p) => names.has(p)) || !REPORT_WORDS.has(w);
  });
}

/** Whether any of these words is the student's name. */
export const namesIn = (words: readonly string[], names: ReadonlySet<string>): boolean =>
  words.some((w) =>
    bare(w)
      .split("-")
      .some((p) => names.has(p))
  );
