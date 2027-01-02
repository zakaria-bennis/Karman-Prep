import { yearOf } from "./year";

/** People picked from a list by name: two of one name are told apart by their email address. */
export function tellApart<T extends { name: string }>(
  people: readonly T[],
  emailOf: (p: T) => string | null | undefined
): T[] {
  const times = new Map<string, number>();
  for (const p of people) times.set(p.name, (times.get(p.name) ?? 0) + 1);
  return people.map((p) => {
    const email = emailOf(p);
    return times.get(p.name)! > 1 && email && email !== p.name
      ? { ...p, name: `${p.name}, ${email}` }
      : p;
  });
}

type Called = { id: string | null; name: string; email?: unknown };

/** What each of these people is called, by their id, however often one is among them: two of one name by their email. */
export function toldApart(people: Iterable<Called>): Map<string, string> {
  const each = new Map([...people].flatMap((p) => (p.id ? [[p.id, { ...p, id: p.id }]] : [])));
  const told = tellApart([...each.values()], (p) => (typeof p.email === "string" ? p.email : null));
  return new Map(told.map((p) => [p.id, p.name]));
}

/** What the person of each row is called among all of them. */
export function calledIn<T>(rows: readonly T[], who: (row: T) => Called): (row: T) => string {
  const told = toldApart(rows.map(who));
  return (row) => {
    const { id, name } = who(row);
    return told.get(id ?? "") ?? name;
  };
}

const A_STUDENT = "A student";
type Claimed = { studentName: string | null; email: string | null };
const claimant = (c: Claimed) => c.studentName ?? c.email ?? A_STUDENT;
/** Who a row of each list is about, for calledIn. */
export const ofClaim = (c: {
  user_id: string;
  studentName: string;
  studentEmail: string | null;
}) => ({
  id: c.user_id,
  name: c.studentName,
  email: c.studentEmail,
});
export const ofProClaim = (c: Claimed & { studentClerkId: string }) => ({
  id: c.studentClerkId,
  name: claimant(c),
  email: c.email,
});
export const ofProgramClaim = (c: Claimed & { studentId: string | null }) => ({
  id: c.studentId,
  name: claimant(c),
  email: c.email,
});
export const ofReport = (r: {
  studentClerkId: string | null;
  studentName: string | null;
  studentEmail: string | null;
  readName: string | null;
}) => ({
  id: r.studentClerkId,
  name: r.studentName ?? r.readName ?? A_STUDENT,
  email: r.studentEmail,
});

type Told = {
  name: string;
  tutor: string | null;
  startsOn: string | null;
  satDate: string | null;
  createdAt: string;
};
const dayIn = (iso: string) => {
  const at = new Date(iso.length === 10 ? `${iso}T18:00:00Z` : iso);
  return at.toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    ...yearOf(at),
  });
};
/** What may tell two classes of one name apart, the plainest first. */
const TELLS: Array<(c: Told) => string | null> = [
  (c) => c.tutor,
  (c) => c.startsOn && `starts ${dayIn(c.startsOn)}`,
  (c) => c.satDate && `SAT ${dayIn(c.satDate)}`,
  (c) => `made ${dayIn(c.createdAt)}`,
];

/** What each class is called in a list, in the order given: its name, and for classes of one name the first thing
 *  that differs among all of them. Alike in everything, they are numbered, the oldest first. */
export function classLabels(classes: readonly Told[]): string[] {
  return classes.map((c) => {
    const same = classes.filter((o) => o.name === c.name);
    if (same.length < 2) return c.name;
    const tell = TELLS.find((of) => {
      const said = same.map(of);
      return said.every(Boolean) && new Set(said).size === same.length;
    });
    if (tell) return `${c.name}, ${tell(c)}`;
    const oldest = [...same].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return `${c.name}, ${oldest.indexOf(c) + 1}`;
  });
}
