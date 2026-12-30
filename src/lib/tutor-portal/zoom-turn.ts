// Which waiting sessions the hourly job asks Zoom about (./zoom-catch-up.ts). Pure, tested.

/** Whose turn it is this hour, when more wait than one go takes: the list goes round, so sessions that were
 *  never recorded do not keep the same others waiting for ever (many tutors, or one with a full code). */
export const turn = <T>(all: readonly T[], most: number, now: number): T[] => {
  if (all.length <= most) return [...all];
  const from = (Math.floor(now / 3_600_000) * most) % all.length;
  return [...all.slice(from), ...all.slice(0, from)].slice(0, most);
};
