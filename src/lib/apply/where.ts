// The time zone, which nobody is asked for. It is this device's own clock setting, which is exact where a country or a state
// has several (Russia, Texas). It is taken only if it belongs to the place they chose: somebody who applies while traveling
// gets their home's zone instead.
import { codeOf, US } from "./countries";

const NAMES: Record<string, string> = {
  E: "America/New_York",
  C: "America/Chicago",
  M: "America/Denver",
  P: "America/Los_Angeles",
  A: "America/Anchorage",
  H: "Pacific/Honolulu",
  // no summer time
  Z: "America/Phoenix",
  // the western islands of Alaska
  W: "America/Adak",
};
/** Each state's zones, the one most of its people live in first. */
const OF_STATE: Record<string, string> = Object.fromEntries(
  (
    "Alabama C,Alaska AW,Arizona ZM,Arkansas C,California P,Colorado M,Connecticut E,Delaware E,District of Columbia E," +
    "Florida EC,Georgia E,Hawaii H,Idaho MP,Illinois C,Indiana EC,Iowa C,Kansas CM,Kentucky EC,Louisiana C,Maine E," +
    "Maryland E,Massachusetts E,Michigan EC,Minnesota C,Mississippi C,Missouri C,Montana M,Nebraska CM,Nevada PM," +
    "New Hampshire E,New Jersey E,New Mexico M,New York E,North Carolina E,North Dakota CM,Ohio E,Oklahoma C,Oregon PM," +
    "Pennsylvania E,Rhode Island E,South Carolina E,South Dakota CM,Tennessee CE,Texas CM,Utah M,Vermont E,Virginia E," +
    "Washington P,West Virginia E,Wisconsin C,Wyoming M"
  )
    .split(",")
    .map((x) => [x.slice(0, x.lastIndexOf(" ")), x.slice(x.lastIndexOf(" ") + 1)])
);

/** What a clock there shows, in winter and in summer: two names for one clock are the same zone. */
const clock = (zone: string) =>
  ["2027-01-15T12:00Z", "2027-07-15T12:00Z"]
    .map((t) => new Date(t).toLocaleString("en-US", { timeZone: zone }))
    .join();

function zonesIn(country: string): readonly string[] {
  try {
    const place = new Intl.Locale(`und-${codeOf(country)}`) as Intl.Locale & {
      getTimeZones?: () => string[];
      timeZones?: string[];
    };
    return place.getTimeZones?.() ?? place.timeZones ?? [];
  } catch {
    return [];
  }
}

export function zoneFor(
  country: string,
  state: string,
  here = Intl.DateTimeFormat().resolvedOptions().timeZone
): string {
  if (!country || (country === US && !state)) return "";
  const own = country === US ? [...(OF_STATE[state] ?? "")].map((x) => NAMES[x]) : zonesIn(country);
  // a browser that does not know a country's zones: this device is the best there is
  if (!own.length || own.some((z) => clock(z) === clock(here))) return here;
  return own[0];
}
