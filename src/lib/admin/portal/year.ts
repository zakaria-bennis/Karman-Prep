/*
 * The year of a day, for every place in the admin that says one: a day of another year says it, because "Feb 2" alone
 * is read as the next one. Spread into the options of toLocaleDateString. Pure, for the server and the browser.
 */
const inCentral = (at: string | number | Date) =>
  new Date(at).toLocaleDateString("en-US", { timeZone: "America/Chicago", year: "numeric" });

export function yearOf(at: string | number | Date, now = Date.now()): { year?: "numeric" } {
  return Number.isNaN(new Date(at).getTime()) || inCentral(at) === inCentral(now)
    ? {}
    : { year: "numeric" };
}
