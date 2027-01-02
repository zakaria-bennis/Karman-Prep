// A status: the recap a parent reads after a session, written the way the founder writes his (his sent
// status emails, read 2026-12-22 for their layout, length and phrasing; none of their words, names or
// scores are kept here). Pure, so it is unit-tested (status.test.ts).
//
//   Subject   "<FirstName> Status (M/D)", the session's date, no year, no leading zeros
//   Body      plain text, no greeting, about 200 words:
//               Session Duration
//               <h-h PM> <zone> (<length>)
//               Session Summary
//               where the student stands: the last exam with both halves, the homework finished, and
//               where the points went, so why the session covered what it did
//               In Math, each skill by name, and how it was taught when the transcript was read
//               In Reading and Writing, the same
//               what is improving, what remains the priority, and the SAT ahead
//               Next Steps
//               the homework set in the portal and when it is due, what the next session does, and when
//               Best regards,
//               <tutor's name>
//
// "We" is the tutor and the student. Every time is in the family's time zone. The draft never invents:
// it uses only what the portal knows (./status-facts.ts), and with a key configured the same facts are
// written out by a model held to them (./status-ai.ts).
import { SKILLS72 } from "@/lib/skills/ids72";
import type { StatusFacts } from "./status-facts";

export interface StatusInput {
  first: string;
  tutorName: string;
  /** The session (ISO). Its end is when the tutor ended it, if that was clearly before the one it was booked for. */
  start: string;
  end: string;
  /** The family's time zone (IANA). */
  zone: string;
  /** Named beside the times: the family's own is not known, or its parents live in two. */
  zoneNamed?: boolean;
  /** Skills covered, in the order taught: from the session's transcript, never from a plan. */
  covered: readonly string[];
  /** Skills only planned, when nothing says what was taught: for the model to look for in the transcript
   *  (./status-ai.ts). The draft never says they were taught. */
  planned?: readonly string[];
  /** Missed practice questions gone through together. */
  reviewed: number;
  /** What the portal knows of how they are doing. */
  facts: StatusFacts;
  /** The homework card's picks for before the next session: skill names. */
  homework: readonly string[];
  /** The day it is due (YYYY-MM-DD). */
  due: string | null;
  /** The next session (ISO), if booked. */
  next: { start: string; end: string } | null;
  /** The student is another tutor's now: no next session with this one is promised. */
  former?: boolean;
}

export interface Status {
  subject: string;
  text: string;
}

const parts = (iso: string, zone: string) => {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).formatToParts(new Date(iso));
  const get = (t: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === t)?.value ?? "";
  return {
    weekday: get("weekday"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    ampm: get("dayPeriod").toUpperCase(),
    zoneName: get("timeZoneName"),
  };
};

const clock = (p: ReturnType<typeof parts>) =>
  p.minute === "00" ? p.hour : `${p.hour}:${p.minute}`;

/** "7–8 PM", "11 AM–12 PM", "4:30–5:30 PM"; with "CST" after it when the family's zone is not known. */
export function timeRange(start: string, end: string, zone: string, named = false): string {
  const a = parts(start, zone);
  const b = parts(end, zone);
  const from = a.ampm === b.ampm ? clock(a) : `${clock(a)} ${a.ampm}`;
  return `${from}–${clock(b)} ${b.ampm}${named ? ` ${a.zoneName}` : ""}`;
}

/** Ended before it could be held: by mistake, or because nobody came. No length is told of it. */
export const barely = (start: string, end: string): boolean =>
  Date.parse(end) - Date.parse(start) < 10 * 60_000;

/** "From 7 PM", for a session ended right after it began, or before. */
function fromWords(start: string, zone: string, named = false): string {
  const a = parts(start, zone);
  return `From ${clock(a)} ${a.ampm}${named ? ` ${a.zoneName}` : ""}`;
}

/** "1 hour", "90 minutes", "2 hours". */
export function lengthWords(start: string, end: string): string {
  const min = Math.round((Date.parse(end) - Date.parse(start)) / 60_000);
  if (min % 60 === 0) return `${min / 60} ${min === 60 ? "hour" : "hours"}`;
  return `${min} ${min === 1 ? "minute" : "minutes"}`;
}

/** "Saturday, December 5" */
export function dayWords(iso: string, zone: string): string {
  const p = parts(iso, zone);
  return `${p.weekday}, ${p.month} ${p.day}`;
}

/** "Maya Status (11/29)" */
export function statusSubject(first: string, start: string, zone: string): string {
  const d = new Date(start);
  const [m, day] = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    month: "numeric",
    day: "numeric",
  })
    .format(d)
    .split("/");
  return `${first} Status (${m}/${day})`;
}

const list = (items: readonly string[]) =>
  items.length <= 1
    ? (items[0] ?? "")
    : items.length === 2
      ? `${items[0]} and ${items[1]}`
      : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;

const NUMBER = [
  "no",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
const count = (n: number) => NUMBER[n] ?? String(n);

/** A skill as the founder writes it in a sentence: "Circle Equations", "Transitions (Contrast)". */
export function skillTitle(name: string): string {
  const small = new Set(["a", "an", "and", "of", "to", "in", "the", "with"]);
  const [head, tail] = name.split(": ");
  const cap = (words: string) =>
    words
      .split(" ")
      .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(" ")
      .replace(/-([a-z])/g, (_, c: string) => `-${c.toUpperCase()}`);
  return tail ? `${cap(head)} (${cap(tail)})` : cap(head);
}
/** Skills named in a row. Two whose own names hold an "and" are kept apart by a comma, unless a bracket closes the
 *  first. */
const titles = (names: readonly string[]) => {
  const all = names.map(skillTitle);
  return all.length === 2 && all.some((n, i) => n.includes(" and ") && (i > 0 || !n.endsWith(")")))
    ? `${all[0]}, and ${all[1]}`
    : list(all);
};

/** "Sunday, December 27", from a calendar day. */
export const dueWords = (day: string) => dayWords(`${day}T12:00:00Z`, "UTC");

/** The homework sentence of Next Steps: exactly the skills on the homework card. */
export function homeworkSentence(
  first: string,
  skills: readonly string[],
  due: string | null = null
): string {
  if (skills.length === 0)
    return `For homework, ${first} should keep up with the study plan in the Karman portal.`;
  const sets = skills.length === 1 ? "a practice set" : "practice sets";
  return `For homework, ${first} was assigned ${sets} on ${titles(skills)} in the Karman portal${due ? `, due ${dueWords(due)}` : ""}.`;
}

const HOMEWORK = /For homework, [^\n]*?\.(?=\s+[A-Z]|\n|$)/;

/** The status with its homework sentence swapped for the card's current picks. Text the tutor has
 *  rewritten so that no homework sentence is left stays as it is. */
export function withHomework(
  text: string,
  first: string,
  skills: readonly string[],
  due: string | null = null,
  next: StatusInput["next"] = null,
  /** The family's clock, which says the day that session is on. */
  zone?: string
): string {
  if (!HOMEWORK.test(text)) return text;
  return withReview(
    text.replace(HOMEWORK, () => homeworkSentence(first, skills, due)),
    skills.length > 0 && dueBy(due, next, zone)
  );
}

/** The status with its homework sentence, in a paragraph of its own, when the tutor has taken it out. */
export function addHomework(
  text: string,
  first: string,
  skills: readonly string[],
  due: string
): string {
  const said = homeworkSentence(first, skills, due);
  // in the place of a sentence that says there is none: both would stand there
  const none = /(^|[\s.])(?:There(?:'s| is) )?no homework\b[^.!\n]*(?:[.!]|(?=\n|$))/i;
  if (none.test(text)) return text.replace(none, (_, before: string) => `${before}${said}`);
  const steps = /(^|\n)Next Steps\n\n/;
  if (steps.test(text)) return text.replace(steps, (at) => `${at}${said}\n\n`);
  const end = text.lastIndexOf("\n\nBest regards,");
  const body = end < 0 ? text.trimEnd() : text.slice(0, end);
  return `${body}\n\n${said}${end < 0 ? "" : text.slice(end)}`.trimStart();
}

const SECTION = new Map(SKILLS72.map((s) => [s.name, s.section]));

/** Where they stand and why the session covered what it did. */
function standing(i: StatusInput): string {
  const { exam, done, week } = i.facts;
  const out: string[] = [];
  if (exam) {
    const halves = `(${exam.reading} Reading and Writing, ${exam.math} Math)`;
    const moved =
      exam.change === null || exam.change === 0
        ? ""
        : exam.change > 0
          ? `, ${exam.change} points higher than on the exam before`
          : `, ${-exam.change} points lower than on the exam before`;
    out.push(
      exam.fresh
        ? `${i.first} completed a full practice exam since our last session and scored a ${exam.total} ${halves}${moved}.`
        : `On the most recent practice exam, ${i.first} scored a ${exam.total} ${halves}${moved}.`
    );
    const focus = exam.costly.filter((c) => i.covered.includes(c)).slice(0, 2);
    if (focus.length > 0)
      out.push(
        `${focus.length === 1 ? `${titles(focus)} was one of the skills` : `${titles(focus)} were the skills`} that cost the most points, so we made ${focus.length === 1 ? "it" : "them"} a focus of this session.`
      );
    else if (exam.costly.length > 0)
      out.push(`Most of the missed points came from ${titles(exam.costly.slice(0, 2))}.`);
  }
  if (done.length > 0)
    out.push(`${i.first} ${exam ? "also " : ""}finished the homework on ${titles(done)}.`);
  if (week)
    out.push(
      `Over the past week, ${i.first} answered ${week.answered} questions in the portal and got ${week.right} percent of them right.`
    );
  return out.join(" ");
}

/** One section's skills, by name alone. How each was taught is only in what was said, which the model reads
 *  (./status-ai.ts): a method written here would be a guess. */
function taught(i: StatusInput, section: "Math" | "Reading and Writing"): string {
  const skills = i.covered.filter((c) => SECTION.get(c) === section);
  if (skills.length === 0) return "";
  const w = i.facts.weak.find((x) => x.skill === skills[0]);
  return [
    `In ${section}, we covered ${titles(skills)}.`,
    w &&
      w.missed >= 2 &&
      `${i.first} had missed ${count(w.missed)} of the last ${count(w.of)} questions on ${skills.length === 1 ? "this skill" : skillTitle(skills[0])}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** The homework a written status names: what it said was set, whoever chose it. Null: it has no such sentence. */
export function homeworkIn(text: string): string[] | null {
  const said = HOMEWORK.exec(text)?.[0].toLowerCase();
  if (!said) return null;
  const named = SKILLS72.flatMap(({ name }) => {
    const title = skillTitle(name).toLowerCase();
    const at = said.search(
      new RegExp(`(?<![\\w-])${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`)
    );
    return at < 0 ? [] : [{ name, at, end: at + title.length }];
  });
  return (
    named
      // one skill's name can hold another's
      .filter((k) => !named.some((x) => x !== k && x.at <= k.at && x.end >= k.end))
      .sort((a, b) => a.at - b.at)
      .map((k) => k.name)
  );
}

/** ", due Friday, January 8", as we write it, or "due Jan 8" or "by January 8th" as a tutor types it. */
const DUE =
  /,? (?:due|by)(?: on| by)? (?:[A-Z][a-z]+day,? )?((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*)\.? (\d{1,2})(?:st|nd|rd|th)?\b(?:, \d{4})?/;

/** The day the status says its homework is due, "2027-01-08": the one nearest to today. Null when it names none. */
export function dueIn(text: string, today: string): string | null {
  const said = DUE.exec(HOMEWORK.exec(text)?.[0] ?? "");
  if (!said) return null;
  const now = Date.parse(`${today}T12:00:00Z`);
  const year = Number(today.slice(0, 4));
  const days = [year - 1, year, year + 1]
    .map((y) => Date.parse(`${said[1]} ${said[2]}, ${y} 12:00:00 UTC`))
    .filter((at) => !Number.isNaN(at))
    .sort((a, b) => Math.abs(a - now) - Math.abs(b - now));
  return days.length ? new Date(days[0]).toISOString().slice(0, 10) : null;
}

/** The status with the day its homework is due changed, and no homework to go over in a session before that. `moved`:
 *  what to tell the tutor, or null when the words gave no such day. */
export function withDue(
  text: string,
  due: string,
  next: StatusInput["next"],
  zone: string,
  was: RegExp = DUE
): { text: string; moved: string | null } {
  const now = text.replace(HOMEWORK, (said) => said.replace(was, () => `, due ${dueWords(due)}`));
  if (now === text) return { text, moved: null };
  return {
    text: dueBy(due, next, zone) ? now : withReview(now, false),
    moved: `The homework is now due ${dueWords(due)}.`,
  };
}

/** What a status sets: the homework its own sentence names and the day it gives, else what is ticked, by the day
 *  offered, so that the parents read what the portal has. `none`: its sentence names no skill of ours, so none is set.
 *  `stop`: why it can't go like this. */
export function homeworkOf(
  text: string,
  ticked: readonly string[],
  due: string,
  today: string
): { skills: readonly string[]; due: string; none: boolean; stop: string | null } {
  const skills = homeworkIn(text) ?? ticked;
  const said = HOMEWORK.exec(text)?.[0] ?? "";
  const day = dueIn(text, today);
  const stop =
    skills.length > MOST_HOMEWORK
      ? `A status can set ${MOST_HOMEWORK} skills at most, and this one names ${skills.length}.`
      : skills.length > 0 && !day && /\bdue\b|\bby (?:[A-Z]|\d)/.test(said)
        ? `We couldn't read the day the homework is due. Write it like this: due ${dueWords(due)}.`
        : null;
  const none = !!said && skills.length === 0 && !said.includes("keep up with the study plan");
  return { skills, due: day ?? due, none, stop };
}
/** Skills a status sets at most. */
export const MOST_HOMEWORK = 3;
export const NONE_NAMED =
  "The homework sentence names no skill we know, so Send sets no homework. Tick a skill to set it.";

/** The homework is there to go over in the next session. */
const dueBy = (due: string | null, next: StatusInput["next"], zone?: string) =>
  !due || !next || due <= new Date(next.start).toLocaleDateString("en-CA", { timeZone: zone });

/** "go over any missed questions from the homework" only when there is some by then. */
const withReview = (text: string, ready: boolean): string =>
  text.replace(
    /(In our next session, we will go over any missed questions)(?: from the homework)?(?=\.| and continue with )/,
    (_, go: string) => `${go}${ready ? " from the homework" : ""}`
  );

type Zoned = Pick<StatusInput, "zone" | "zoneNamed">;

/** "The next session is scheduled for Friday, January 8, from 7 to 8 PM." */
export const nextSentence = (next: NonNullable<StatusInput["next"]>, i: Zoned) =>
  `The next session is scheduled for ${whenWords(next, i)}.`;

/** "Friday, January 8, from 7 to 8 PM" */
export const whenWords = (at: { start: string; end: string }, i: Zoned) =>
  `${dayWords(at.start, i.zone)}, from ${timeRange(at.start, at.end, i.zone, i.zoneNamed).replace("–", " to ")}`;

/** That sentence whole, as only we write it, whichever session it names. */
export const NEXT =
  /The next session is scheduled for ([A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}), from [\d:]+(?: [AP]M)? to [\d:]+ [AP]M(?: (?:GMT[+-][\d:]+|[A-Z]{2,5}))?\.(?=\s|$)/;

/** The status with this sentence of ours (`was`) telling of the session there is now, or gone with none. */
export function withNext(text: string, was: string, next: StatusInput["next"], i: Zoned): string {
  const at = was ? text.indexOf(was) : -1;
  if (at < 0) return text;
  const [before, after] = [text.slice(0, at), text.slice(at + was.length)];
  if (next) return before + nextSentence(next, i) + after;
  return before.endsWith(" ")
    ? before.slice(0, -1) + after
    : before + after.replace(/^(?: |\n+)/, "");
}

/** When the session was, and how long. */
export const hoursOf = (i: Pick<StatusInput, "start" | "end"> & Zoned): string =>
  barely(i.start, i.end)
    ? fromWords(i.start, i.zone, i.zoneNamed)
    : `${timeRange(i.start, i.end, i.zone, i.zoneNamed)} (${lengthWords(i.start, i.end)})`;

/** The status with its line of when the session was, if it has one, telling this time. */
export const withTime = (text: string, i: Parameters<typeof hoursOf>[0]): string =>
  text.replace(/^Session Duration\n\n[^\n]+/, () => `Session Duration\n\n${hoursOf(i)}`);

/** "7–8 PM (1 hour)", as only we write it, wherever it stands in the words. */
const HOURS =
  /\d{1,2}(?::\d\d)?(?: [AP]M)?–\d{1,2}(?::\d\d)? [AP]M \((?:1 hour|\d+ hours|\d+ minutes?)\)/;
export const saysHours = (text: string): boolean => HOURS.test(text);

/** The tutor's words with these hours in the place of ours. Nothing else is touched. */
export const withHours = (text: string, hours: string | null): string =>
  hours ? text.replace(HOURS, () => hours) : text;

/** The same, and where the words have none of ours any more, put in over the summary as we write them. */
export function addHours(text: string, hours: string): string {
  if (saysHours(text)) return withHours(text, hours);
  const said = `Session Duration\n\n${hours}\n\n`;
  const heading = text.search(/^(?:Session Summary|Next Steps)$/m);
  // in words with no headings, under their greeting
  const hello = /^\s*(?:Hi|Hello|Hey|Dear|Good (?:morning|afternoon|evening))\b[^\n]{0,60}\n\s*\n/i;
  const at = heading < 0 ? (hello.exec(text)?.[0].length ?? 0) : heading;
  return text.slice(0, at) + said + text.slice(at);
}

/** The words without our line of when it was. */
export const withoutHours = (text: string): string =>
  text.replace(
    new RegExp(`(^|\\n)Session Duration\\n\\n${HOURS.source}\\n\\n`),
    (_, before: string) => before
  );

/** The status gives no length, as its session was ended right after it began. */
export const noLength = (text: string): boolean => /(^|\n)Session Duration\n\nFrom /.test(text);

/** A draft nobody has edited, with what may have changed since as it stands now: when the session ended, and its Next
 *  Steps (the homework, its day, the next session). */
export const asItStands = (text: string, i: StatusInput): string =>
  withTime(text, i).replace(
    /(^|\n)Next Steps\n\n[\s\S]*?(?=\n\nBest regards,)/,
    (_, before: string) => `${before}Next Steps\n\n${nextSteps(i)}`
  );

/** What is improving, what is left, and what it is for. */
function outlook(i: StatusInput): string {
  const { improving, weak, habit, sat } = i.facts;
  const out: string[] = [];
  if (improving.length > 0) {
    const [a, b] = improving;
    out.push(
      `${i.first} is improving in ${skillTitle(a.skill)}, where accuracy has gone from ${a.from} to ${a.to} percent${b ? `, and in ${skillTitle(b.skill)}, from ${b.from} to ${b.to} percent` : ""}.`
    );
  }
  const left = weak.map((w) => w.skill).filter((s) => !i.covered.includes(s));
  const priority = (left.length > 0 ? left : i.covered).slice(0, 2);
  if (habit) out.push(`One habit we are working on is ${habit}.`);
  if (priority.length > 0)
    out.push(
      `Building consistency in ${titles(priority)} remains the priority going forward${sat ? ` as we prepare for the SAT on ${dueWords(sat)}` : ""}.`
    );
  else if (sat) out.push(`We are preparing for the SAT on ${dueWords(sat)}.`);
  return out.join(" ");
}

function nextSteps(i: StatusInput): string {
  const out = [homeworkSentence(i.first, i.homework, i.due)];
  const open = i.facts.open.filter((o) => !i.homework.includes(o));
  if (open.length > 0) out.push(`The earlier homework on ${titles(open)} is still open.`);
  const ahead = (i.facts.ahead ?? []).filter((o) => !i.homework.includes(o.name));
  for (const due of new Set(ahead.map((o) => o.due))) {
    const on = titles(ahead.filter((o) => o.due === due).map((o) => o.name));
    out.push(`${i.first} also has homework on ${on}${due ? `, due ${dueWords(due)}` : ""}.`);
  }
  if (i.former) return out.join(" ");
  const then = i.facts.weak.map((w) => w.skill).filter((s) => !i.covered.includes(s))[0];
  out.push(
    `In our next session, we will go over any missed questions from the homework${then ? ` and continue with ${skillTitle(then)}` : ""}.`
  );
  if (i.next) out.push(nextSentence(i.next, i));
  return withReview(out.join(" "), i.homework.length > 0 && dueBy(i.due, i.next, i.zone));
}

/** The parts of a status that frame the summary, so that a rewritten one keeps them word for word. */
export function wrapStatus(i: StatusInput, summary: string): Status {
  const text = [
    "Session Duration",
    hoursOf(i),
    // with nothing known there is no summary, and no heading over nothing
    summary && `Session Summary\n\n${summary}`,
    "Next Steps",
    nextSteps(i),
    `Best regards,\n${i.tutorName}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { subject: statusSubject(i.first, i.start, i.zone), text };
}

export function draftStatus(i: StatusInput): Status {
  const math = taught(i, "Math");
  const reading = taught(i, "Reading and Writing");
  const reviewed =
    i.reviewed > 0
      ? `We ${i.covered.length > 0 ? "also " : ""}went back through ${i.reviewed === 1 ? "a question" : `${count(i.reviewed)} questions`} ${i.first} had missed in practice and worked out where ${i.reviewed === 1 ? "it" : "each one"} went wrong.`
      : "";
  const paragraphs = [
    standing(i),
    math,
    reading,
    [reviewed, outlook(i)].filter(Boolean).join(" "),
  ].filter(Boolean);
  return wrapStatus(i, paragraphs.join("\n\n"));
}

/** The skills a transcript or notes name, in the order first named. A cheap, private reading
 *  that needs no AI: it only matches the skills' own names. */
export function skillsNamed(transcript: string, max = 4): string[] {
  const text = transcript.toLowerCase();
  return SKILLS72.map((s) => ({ name: s.name, at: text.indexOf(s.name.toLowerCase()) }))
    .filter((s) => s.at >= 0 && s.name.length > 5)
    .sort((a, b) => a.at - b.at)
    .slice(0, max)
    .map((s) => s.name);
}

/** A mailto: link that opens the tutor's own email app with the status filled in. Several parents go in
 *  Bcc, so none of them is shown another's address. */
export function mailtoLink(to: readonly string[], s: Status): string {
  const all = to.map(encodeURIComponent).join(",");
  return `mailto:${to.length > 1 ? `?bcc=${all}&` : `${all}?`}subject=${encodeURIComponent(s.subject)}&body=${encodeURIComponent(s.text)}`;
}
