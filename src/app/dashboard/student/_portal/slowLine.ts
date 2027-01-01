// The line the student is on, as far as the browser says (Safari and Firefox say nothing: theirs counts as good).
type Line = { saveData?: boolean; effectiveType?: string };
const line = () => (navigator as Navigator & { connection?: Line }).connection;

/** A line too slow, or a phone asked to save data: nothing is fetched before it is wanted. */
export const barely = () => line()?.saveData === true || /2g/.test(line()?.effectiveType ?? "");

/** Not a good line: what is only for show stays out. */
export const slowLine = () => barely() || line()?.effectiveType === "3g";
