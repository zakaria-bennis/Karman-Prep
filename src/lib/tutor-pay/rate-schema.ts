// A pay rate as it is typed, checked on the server. Apart from rules.ts, which the browser reads too.
import { z } from "zod";

/** An hourly rate the admin may set: whole cents, from nothing to $500. 32.55 times 100 is
 *  3254.9999999999995 to a computer, so the cents are compared loosely. */
export const rateSchema = z
  .number({ message: "Type the rate as a number." })
  .min(0, "A rate can't be below zero.")
  .max(500, "That rate looks too high. $500 an hour is the most.")
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use dollars and cents.");
