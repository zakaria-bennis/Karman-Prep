/*
 * What names a person goes before anything is sent to the AI, and a name is put back in what it answers. A
 * student is "S1", a tutor "T1", a parent "P1"; a school is "[school 1]". Emails, phone numbers, links,
 * handles and account ids are taken out and never put back. What cannot be caught: a name nobody told us,
 * a name spelled wrong, and an address written out in words. Pure.
 */
type Name = string | null | undefined;
/** Who each label stands for: the first name, then the last. */
export type Cast = Readonly<Record<string, readonly Name[]>>;
/** A name as it may be written, and what stands in its place. */
export type Swap = readonly [name: string, label: string];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "");

/** First names that are also everyday words: only with a capital are they a name. */
const WORDS = new Set(
  (
    "will mark grace hope joy may june april august rose faith art bill rob pat drew chase grant max dean " +
    "miles price penny ray sky summer autumn dawn eve ivy jade lily olive pearl ruby violet hazel heather " +
    "holly iris daisy melody harmony destiny trinity angel angle chance chase hunter mason parker carter " +
    "cooper page paige reed royal king prince early young long short small white black brown green gray " +
    "stone wood woods field hill hall lake park rice bush field cook baker butler porter fisher miller " +
    "weaver church day winter snow moon star bell case best good rich wise love major minor power powers " +
    "root roots point line line sample mean range given so an in to do he she you i a be my me we us"
  ).split(" ")
);

const SOCIAL =
  /(?:^|\.)(?:instagram|snapchat|tiktok|discord|t\.me|telegram|whatsapp|wa\.me|facebook|fb|twitter|x\.com|reddit|threads|bsky|kik|youtube|youtu\.be|linktr)\b/i;

/** Emails, numbers, links, handles and ids, each replaced by what it was. */
export const withoutDetails = (text: string): string =>
  text
    .replace(/[\p{L}\d._%+'-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu, "[email]")
    .replace(
      /\b(?:https?:\/\/|www\.)([a-z0-9.-]+)[^\s,]*|\b((?:[a-z0-9-]+\.)+[a-z]{2,6})\/[^\s,]*/gi,
      (_, a?: string, b?: string) =>
        SOCIAL.test(a ?? b ?? "") ? "[link to a social app]" : "[link]"
    )
    .replace(/(?<![\w.])@[a-z0-9_][\w.]{2,}/gi, "[handle]")
    .replace(
      /(?<![\d.])(?:(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\+\d[\d\s().-]{7,}\d)(?![\d.]\d|\d)/g,
      "[number]"
    )
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b|\buser_[a-z0-9]{16,}\b/gi, "[id]");

/** A school by its name; "Lincoln High" only where somebody goes there. */
const SCHOOL =
  /(?<![\p{L}])(?!Karman|Khan)(?:(?:St\.|\p{Lu}[\p{L}'’-]*)\s+){1,4}(?:High School|Middle School|Junior High|Prep School|Preparatory School|Charter School|Academy|Magnet School)(?!\p{L})|(?<=\b(?:at|to|from|attend) )(?:(?:St\.|\p{Lu}[\p{L}'’-]*)\s+){1,3}High(?!\p{L})/gu;

/** Takes the names out of a text. A name that is also a word goes only where it has its capital. */
export function hideNames(swaps: readonly Swap[]): (text: string) => string {
  const to = new Map<string, string>();
  const all = swaps
    .map(([n, label]): Swap => [n.trim(), label])
    .filter(([n]) => n.length > 1)
    .sort((a, b) => b[0].length - a[0].length);
  for (const [n, label] of all)
    for (const form of [n.toLowerCase(), plain(n).toLowerCase()])
      if (!to.has(form)) to.set(form, label);
  if (!to.size) return (text) => text;
  const any = new RegExp(`(?<!\\p{L})(?:${[...to.keys()].map(escape).join("|")})(?!\\p{L})`, "giu");
  return (text) =>
    text.replace(any, (m) =>
      WORDS.has(m.toLowerCase()) && !/^\p{Lu}/u.test(m) ? m : to.get(m.toLowerCase())!
    );
}

const LAST = "-Last";
export interface Cover {
  hide(text: string): string;
  /** The same answer with the names back, in every string in it. */
  back<T>(answer: T): T;
  /** Whether any name was taken out so far. */
  used(): boolean;
}

/** One call's own cover: what it hid, it can put back. */
export function coverOf(cast: Cast = {}): Cover {
  const names = new Map<string, string>();
  const swaps: Swap[] = [];
  for (const [label, all] of Object.entries(cast))
    all.forEach((n, i) => {
      const name = n?.trim();
      if (!name) return;
      const stands = i ? `${label}${LAST}` : label;
      if (!names.has(stands)) names.set(stands, name);
      swaps.push([name, stands]);
    });
  const named = hideNames(swaps);
  const schools: string[] = [];
  let used = false;
  const school = (said: string) => {
    if (!schools.includes(said)) schools.push(said);
    return `[school ${schools.indexOf(said) + 1}]`;
  };
  const labels = [...names.keys()].sort((a, b) => b.length - a.length);
  const any = labels.length
    ? new RegExp(`(?<![\\p{L}\\d])(?:${labels.map(escape).join("|")})(?![\\p{L}\\d])`, "gu")
    : null;
  const text = (said: string) =>
    (any && used ? said.replace(any, (m) => names.get(m)!) : said).replace(
      /\[school (\d+)\]/g,
      (m, n: string) => schools[Number(n) - 1] ?? m
    );
  const back = (v: unknown): unknown =>
    typeof v === "string"
      ? text(v)
      : Array.isArray(v)
        ? v.map(back)
        : v && typeof v === "object"
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)]))
          : v;
  return {
    hide(said) {
      const bare = named(withoutDetails(said).replace(SCHOOL, school));
      if (any && bare.search(any) >= 0) used = true;
      return bare;
    },
    back: <T>(answer: T) => back(answer) as T,
    used: () => used,
  };
}

/** Said to the model when a label stands in its text. */
export const LABELS_SAY =
  "To keep people private, S1 stands for the student's name, T1 for the tutor's and P1 for a parent's. Write a label exactly as it is wherever you would write that person's name, and never explain it.";

/** A whole name in its two parts. */
export function personOf(name: Name): { first: string | null; last: string | null } {
  const [first = null, ...rest] = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return { first, last: rest.join(" ") || null };
}
