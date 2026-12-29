// Finds a school as its name is typed, on the Schools page's call form. The federal lists of public and
// private high schools (scripts/dev/school-names.ts) are cut into small files in public/school-names/, one
// for the first two letters of a word, and a school is in the file of each word of its name and town. A
// search reads one file, so the whole list never reaches a visitor.

export interface SchoolName {
  name: string;
  /** "Austin, TX" */
  place: string;
}

/** Words nearly every school carries: no file of their own, and no help in finding one. */
const COMMON = new Set([
  "high",
  "school",
  "schools",
  "the",
  "academy",
  "charter",
  "of",
  "and",
  "at",
  "for",
  "hs",
  "sr",
  "senior",
]);

/** Lower case, without accents, apostrophes or marks: "St. Mary's" is "st marys". */
export const fold = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’.]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** The typed words that tell one school from another: "Lincoln HS" and "Lincoln High School" are one wish. */
const telling = (words: string): string[] =>
  fold(words)
    .split(" ")
    .filter((w) => w.length > 1 && !COMMON.has(w));

/** The files a school belongs in. */
export const filesOf = (s: SchoolName): string[] => [
  ...new Set(telling(`${s.name} ${s.place.replace(/, ..$/, "")}`).map((w) => w.slice(0, 2))),
];

/** The file to read for what was typed: its longest telling word's, or none yet. */
export function fileFor(query: string): string | null {
  const words = telling(query);
  return words.length ? words.reduce((a, b) => (b.length > a.length ? b : a)).slice(0, 2) : null;
}

/** The schools that hold every telling word at the start of one of theirs: first the high school of just
 *  that name, then names that begin with the word, hold it whole, or hold its beginning; a town alone comes
 *  last. The shorter name goes before the longer. */
export function match(query: string, list: readonly SchoolName[], most = 6): SchoolName[] {
  const words = telling(query);
  if (!words.length) return [];
  const [first] = words;
  const plain = `${words.join(" ")} high school`;
  return list
    .flatMap((s) => {
      const name = ` ${fold(s.name)} `;
      const hay = `${name}${fold(s.place)}`;
      if (!words.every((w) => hay.includes(` ${w}`))) return [];
      const rank = [
        name === ` ${plain} ` || name === ` ${fold(query)} `,
        name.startsWith(` ${first} `),
        name.includes(` ${first} `),
        name.startsWith(` ${first}`),
        name.includes(` ${first}`),
      ].indexOf(true);
      return [{ s, rank: rank < 0 ? 5 : rank }];
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.s.name.length - b.s.name.length ||
        a.s.name.localeCompare(b.s.name) ||
        a.s.place.localeCompare(b.s.place)
    )
    .slice(0, most)
    .map((x) => x.s);
}

const read = new Map<string, Promise<SchoolName[]>>();
/** One file's schools, kept once read. A file that is not there holds none; one that failed is asked again. */
function load(file: string): Promise<SchoolName[]> {
  const had = read.get(file);
  if (had) return had;
  const get = fetch(`/school-names/${file}.json`).then(async (r) => {
    if (r.status === 404) return [];
    if (!r.ok) throw new Error(String(r.status));
    return ((await r.json()) as [string, string][]).map(([name, place]) => ({ name, place }));
  });
  read.set(file, get);
  get.catch(() => read.delete(file));
  return get;
}

/** Schools for what was typed. Without the network there are none, and the name is typed by hand. */
export async function findSchools(query: string): Promise<SchoolName[]> {
  const file = fileFor(query);
  if (!file) return [];
  return load(file).then(
    (list) => match(query, list),
    () => []
  );
}
