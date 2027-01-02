// The classes a paid Cohort seat can be put in. Pure, safe anywhere.

/** Classes on the SAT the family bought and no other, and of those the ones in the student's score band when there
 *  are any. A seat whose SAT is not known, or a class with no SAT set, is left for the founder to judge. */
export function classesFor<T extends { band: string | null; sat: string | null }>(
  seat: { band: string | null; sat: string | null },
  open: readonly T[]
): T[] {
  const onSat = open.filter((c) => !seat.sat || !c.sat || c.sat === seat.sat);
  const inBand = onSat.filter((c) => !seat.band || !c.band || c.band === seat.band);
  return inBand.length ? inBand : onSat;
}
