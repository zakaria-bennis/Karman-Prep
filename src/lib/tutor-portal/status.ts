// A status: the recap a parent reads after a session, in the founder's own format (his past status
// emails, 2026-10-26; adapted to Karman 2026-11-30). Pure, so it is unit-tested (status.test.ts).
//
//   Subject   "<FirstName> Status (M/D)", the session's date, no year, no leading zeros
//   Body      plain text, no greeting:
//               Session Duration
//               <Weekday, Month D>, <h-h PM> <Zone> (<length>)
//               Session Summary
//               two short paragraphs, third person, past tense, naming topics and strategies,
//               never question numbers or passages; the last sentence says what remains the
//               priority
//               Next Steps
//               the homework assigned, then the next session's date and time
//               Best regards,
//               <tutor's name>
//
// Every time is in the family's time zone. The drafter never invents: it uses only what the portal
// knows (the plan, what was marked covered, homework set, the next booking) and, with no AI key,
// the 72 skills a transcript names.
import { SKILLS72 } from "@/lib/skills/ids72";

export interface StatusInput {
  first: string;
  tutorName: string;
  /** The session (ISO). */
  start: string;
  end: string;
  /** The family's time zone (IANA). */
  zone: string;
  /** Skills covered, in the order taught. */
  covered: readonly string[];
  /** Missed practice questions gone through together. */
  reviewed: number;
  /** What is still weak after today, the most important first. */
  priority: readonly string[];
  /** The homework card's picks for before the next session: skill names. */
  homework: readonly string[];
  /** The next session (ISO), if booked. */
  next: { start: string; end: string } | null;
  /** The tutor's own words on how it went, kept as written (a sentence or two). */
  remark?: string | null;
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
    timeZoneName: "longGeneric",
  }).formatToParts(new Date(iso));
  const get = (t: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === t)?.value ?? "";
  return {
    weekday: get("weekday"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    ampm: get("dayPeriod").toUpperCase(),
    zoneName: get("timeZoneName").replace(/ Time$/, ""),
  };
};

const clock = (p: ReturnType<typeof parts>) =>
  p.minute === "00" ? p.hour : `${p.hour}:${p.minute}`;

/** "7-8 PM Pacific", "11 AM-12 PM Eastern", "4:30-5:30 PM Central". */
export function timeRange(start: string, end: string, zone: string): string {
  const a = parts(start, zone);
  const b = parts(end, zone);
  const from = a.ampm === b.ampm ? clock(a) : `${clock(a)} ${a.ampm}`;
  return `${from}-${clock(b)} ${b.ampm} ${a.zoneName}`;
}

/** "1 hour", "90 minutes", "2 hours". */
export function lengthWords(start: string, end: string): string {
  const min = Math.round((Date.parse(end) - Date.parse(start)) / 60_000);
  if (min % 60 === 0) return `${min / 60} ${min === 60 ? "hour" : "hours"}`;
  return `${min} minutes`;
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

/** The homework sentence of Next Steps: exactly the skills on the homework card. */
export function homeworkSentence(first: string, skills: readonly string[]): string {
  if (skills.length === 0)
    return `For homework, ${first} should keep up the Daily 10 in the Karman portal.`;
  return skills.length === 1
    ? `For homework, ${first} was assigned a ${skills[0]} practice set in the Karman portal.`
    : `For homework, ${first} was assigned practice sets on ${list(skills)} in the Karman portal.`;
}

const HOMEWORK = /For homework, [^\n]*?\.(?=\s+The next session|\n|$)/;

/** The status with its homework sentence swapped for the card's current picks. Text the tutor has
 *  rewritten so that no homework sentence is left stays as it is. */
export function withHomework(text: string, first: string, skills: readonly string[]): string {
  return text.replace(HOMEWORK, () => homeworkSentence(first, skills));
}

export function draftStatus(i: StatusInput): Status {
  const covered = i.covered.length > 0 ? i.covered : i.priority.slice(0, 2);
  const one: string[] = [];
  if (covered.length > 0)
    one.push(
      `In this session, ${i.first} worked on ${list(covered)}, building the method for each step by step and applying it to SAT-style questions.`
    );
  else one.push(`In this session, ${i.first} worked through SAT practice with ${i.tutorName}.`);
  if (i.reviewed > 0)
    one.push(
      i.reviewed === 1
        ? `${i.first} also went back over one question missed in practice since the last session, working out where the approach went wrong and how to avoid that trap next time.`
        : `${i.first} also went back over ${count(i.reviewed)} questions missed in practice since the last session, working out where each approach went wrong and how to avoid those traps next time.`
    );
  const two: string[] = [];
  if (i.remark?.trim()) two.push(i.remark.trim().replace(/\s+/g, " "));
  const priority = i.priority.filter((p) => !covered.includes(p)).slice(0, 2);
  two.push(
    priority.length > 0
      ? `Building consistency in ${list(priority)} remains the priority going forward.`
      : covered.length > 0
        ? `Building consistency in ${list(covered.slice(0, 2))} remains the priority going forward.`
        : "Building steady daily practice remains the priority going forward."
  );
  const next: string[] = [];
  next.push(homeworkSentence(i.first, i.homework));
  if (i.next)
    next.push(
      `The next session is scheduled for ${dayWords(i.next.start, i.zone)}, from ${timeRange(i.next.start, i.next.end, i.zone)}.`
    );
  const text = [
    "Session Duration",
    "",
    `${dayWords(i.start, i.zone)}, ${timeRange(i.start, i.end, i.zone)} (${lengthWords(i.start, i.end)})`,
    "",
    "Session Summary",
    "",
    one.join(" "),
    "",
    two.join(" "),
    "",
    "Next Steps",
    "",
    next.join(" "),
    "",
    "Best regards,",
    i.tutorName,
  ].join("\n");
  return { subject: statusSubject(i.first, i.start, i.zone), text };
}

/** The 72 skills a transcript or notes name, in the order first named. A cheap, private reading
 *  that needs no AI: it only matches the skills' own names. */
export function skillsNamed(transcript: string, max = 4): string[] {
  const text = transcript.toLowerCase();
  return SKILLS72.map((s) => ({ name: s.name, at: text.indexOf(s.name.toLowerCase()) }))
    .filter((s) => s.at >= 0 && s.name.length > 5)
    .sort((a, b) => a.at - b.at)
    .slice(0, max)
    .map((s) => s.name);
}

/** A mailto: link that opens the tutor's own email app with the status filled in. */
export function mailtoLink(to: readonly string[], s: Status): string {
  return `mailto:${to.map(encodeURIComponent).join(",")}?subject=${encodeURIComponent(s.subject)}&body=${encodeURIComponent(s.text)}`;
}
