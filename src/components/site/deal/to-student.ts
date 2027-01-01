import type { PriceProps } from "./pricing-data";

/** The plans as a student reads them: the site's cards speak to a parent ("at your student's level"). Used where the
 *  reader is known to be the student: the plan finder, the end of an exam, the portal. */
export const toStudent = (plans: PriceProps): PriceProps =>
  JSON.parse(JSON.stringify(plans).replaceAll("your student's", "your")) as PriceProps;
