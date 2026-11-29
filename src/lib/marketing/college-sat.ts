/*
 * The average SAT score of students admitted to 41 large four-year colleges, lowest first.
 * Source: U.S. Department of Education, College Scorecard (collegescorecard.ed.gov), field
 * latest.admissions.sat_scores.average.overall, read 2026-11-28. `id` is the college's Scorecard id, so
 * a figure can be checked or refreshed. Colleges that do not report SAT scores (the University of
 * California, for one) are not in it.
 *
 * Shown after an exam beside the student's score (founder, 2026-11-28), always with its source and
 * never as a promise of admission: a score in a college's range is one part of an application.
 */
export const COLLEGE_SAT_SOURCE =
  "Average SAT of admitted students: U.S. Department of Education, College Scorecard.";

export interface CollegeSat {
  name: string;
  state: string;
  /** Average SAT (400 to 1600) of admitted students. */
  sat: number;
  id: number;
}

export const COLLEGE_SAT: readonly CollegeSat[] = [
  { name: "Texas State University", state: "TX", sat: 1103, id: 228459 },
  { name: "UT San Antonio", state: "TX", sat: 1105, id: 229027 },
  { name: "University of North Texas", state: "TX", sat: 1109, id: 227216 },
  { name: "Texas Tech University", state: "TX", sat: 1190, id: 229115 },
  { name: "University of Arizona", state: "AZ", sat: 1246, id: 104179 },
  { name: "University of Houston", state: "TX", sat: 1250, id: 225511 },
  { name: "Michigan State University", state: "MI", sat: 1269, id: 171100 },
  { name: "University of Oregon", state: "OR", sat: 1272, id: 209551 },
  { name: "University of Alabama", state: "AL", sat: 1285, id: 100751 },
  { name: "UT Dallas", state: "TX", sat: 1286, id: 228787 },
  { name: "Texas Christian University", state: "TX", sat: 1298, id: 228875 },
  { name: "Indiana University Bloomington", state: "IN", sat: 1313, id: 151351 },
  { name: "Baylor University", state: "TX", sat: 1329, id: 223232 },
  { name: "Penn State", state: "PA", sat: 1337, id: 214777 },
  { name: "University of Colorado Boulder", state: "CO", sat: 1357, id: 126614 },
  { name: "Florida State University", state: "FL", sat: 1361, id: 134097 },
  { name: "Purdue University", state: "IN", sat: 1364, id: 243780 },
  { name: "Ohio State University", state: "OH", sat: 1387, id: 204796 },
  { name: "UT Austin", state: "TX", sat: 1395, id: 228778 },
  { name: "University of Georgia", state: "GA", sat: 1397, id: 139959 },
  { name: "University of Florida", state: "FL", sat: 1403, id: 134130 },
  { name: "Rutgers University", state: "NJ", sat: 1410, id: 186380 },
  { name: "University of Wisconsin-Madison", state: "WI", sat: 1427, id: 240444 },
  { name: "Southern Methodist University", state: "TX", sat: 1428, id: 228246 },
  { name: "UNC Chapel Hill", state: "NC", sat: 1439, id: 199120 },
  { name: "University of Illinois Urbana-Champaign", state: "IL", sat: 1440, id: 145637 },
  { name: "University of Michigan", state: "MI", sat: 1465, id: 170976 },
  { name: "Boston University", state: "MA", sat: 1480, id: 164988 },
  { name: "Georgia Tech", state: "GA", sat: 1480, id: 139755 },
  { name: "University of Virginia", state: "VA", sat: 1480, id: 234076 },
  { name: "University of Southern California", state: "CA", sat: 1495, id: 123961 },
  { name: "Northeastern University", state: "MA", sat: 1497, id: 167358 },
  { name: "New York University", state: "NY", sat: 1520, id: 193900 },
  { name: "University of Notre Dame", state: "IN", sat: 1520, id: 152080 },
  { name: "Cornell University", state: "NY", sat: 1535, id: 190415 },
  { name: "Duke University", state: "NC", sat: 1548, id: 198419 },
  { name: "Vanderbilt University", state: "TN", sat: 1549, id: 221999 },
  { name: "Harvard University", state: "MA", sat: 1553, id: 166027 },
  { name: "Rice University", state: "TX", sat: 1553, id: 227757 },
  { name: "Stanford University", state: "CA", sat: 1553, id: 243744 },
  { name: "MIT", state: "MA", sat: 1560, id: 166683 },
];

/** Up to `most` colleges whose average is above `from` and at or below `to`, spread across that span. */
export function collegesBetween(from: number, to: number, most = 3): CollegeSat[] {
  const inside = COLLEGE_SAT.filter((c) => c.sat > from && c.sat <= to);
  if (inside.length <= most) return [...inside];
  return Array.from(
    { length: most },
    (_, i) => inside[Math.round((i * (inside.length - 1)) / (most - 1))]
  );
}
