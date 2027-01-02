// The lists behind the drop-downs and the week: every state and the District of Columbia, the hours, the days.
export const STATES = [
  ..."Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida".split(
    ","
  ),
  ..."Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland".split(
    ","
  ),
  ..."Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire".split(
    ","
  ),
  ..."New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon".split(","),
  ..."Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont".split(
    ","
  ),
  ..."Virginia,Washington,West Virginia,Wisconsin,Wyoming".split(","),
] as const;
/** Under 5, then by fives to a full week. */
export const HOURS = [
  "Under 5",
  ...[5, 10, 15, 20, 25, 30, 35].map((n) => `${n} to ${n + 5}`),
] as const;

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_NAMES: Record<(typeof DAYS)[number], string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};
/** Every part of every day: there are school breaks, and students in other time zones. */
export const PARTS = ["Morning", "Afternoon", "Evening"] as const;
/** "Sat Morning" and its like, in the order of the week. */
export const SLOTS: readonly string[] = DAYS.flatMap((d) => PARTS.map((p) => `${d} ${p}`));
/** As it stands in the last look: "Mornings: Sat. Evenings: Mon, Wed". */
export const weekText = (slots: readonly string[]) =>
  PARTS.map((part) => [part, DAYS.filter((d) => slots.includes(`${d} ${part}`))] as const)
    .filter(([, days]) => days.length)
    .map(([part, days]) => `${part}s: ${days.length === 7 ? "every day" : days.join(", ")}`)
    .join(". ");

/** "2027-01-18" as it is read. */
export const dateText = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
