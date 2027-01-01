// The lists behind the drop-downs: every state and the District of Columbia, and the time zones of the fifty states.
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
export const ZONES = ["Eastern", "Central", "Mountain", "Pacific", "Alaska", "Hawaii"] as const;

/** This device's time zone, when it is one of them ("Eastern Time", "Mountain Standard Time"). */
export function zoneHere(): string {
  try {
    const name = new Intl.DateTimeFormat("en-US", { timeZoneName: "longGeneric" })
      .formatToParts(new Date())
      .find((x) => x.type === "timeZoneName")?.value;
    return ZONES.find((z) => name?.startsWith(z)) ?? "";
  } catch {
    return "";
  }
}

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
/** The parts of a day that can be tapped. Students are at school on weekday mornings. */
export const PARTS = [
  { part: "Morning", days: ["Sat", "Sun"] },
  { part: "Afternoon", days: DAYS },
  { part: "Evening", days: DAYS },
] as const;
/** "Sat Morning" and its like, in the order of the week. */
export const SLOTS: readonly string[] = DAYS.flatMap((d) =>
  PARTS.filter((p) => (p.days as readonly string[]).includes(d)).map((p) => `${d} ${p.part}`)
);
/** As it stands in the last look: "Evenings: Mon, Wed. Mornings: Sat". */
export const weekText = (slots: readonly string[]) =>
  PARTS.map(({ part }) => [part, DAYS.filter((d) => slots.includes(`${d} ${part}`))] as const)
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
