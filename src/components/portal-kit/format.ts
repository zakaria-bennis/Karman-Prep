// How every portal writes a number, the student portal's way: "62%", "1,240", "3 of 5", "+12" and
// "−12" (a real minus sign), "1h 5m", "Nov 5".
export { clock as span } from "@/app/dashboard/student/_portal/progressStats";

/** A share from 0 to 1 as "62%". */
export const pct = (share: number) => `${Math.round((Number.isFinite(share) ? share : 0) * 100)}%`;
/** A count with its thousands: "1,240". */
export const count = (n: number) => n.toLocaleString("en-US");
/** A part of a whole: "3 of 5". */
export const outOf = (part: number, whole: number) => `${count(part)} of ${count(whole)}`;
/** A change with its sign: "+12", "−12", "0". */
export const signed = (n: number) => (n > 0 ? `+${count(n)}` : n < 0 ? `−${count(-n)}` : "0");
/** Dollars from cents: "$1,200", or "$12.50" when there are cents. */
export const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: cents % 100 ? 2 : 0,
  });
/** A day as "Nov 5". */
export const shortDay = (at: string | number | Date, timeZone?: string) =>
  new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone });
