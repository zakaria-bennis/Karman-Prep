// The student pictured on the SAT Program page, on its score graph and in the parent portal's pictures (founder,
// 2026-12-28: from a 1210 to a 1530, the same climb in both places). Made up; the graph's dashed line is the score
// we really guarantee from that start (offer.ts).
export const CLIMB = {
  start: 1210,
  end: 1530,
  /** The start, then the score of each week's practice test. Uneven, as real progress is. */
  scores: [1210, 1240, 1280, 1270, 1330, 1400, 1390, 1440, 1490, 1530],
} as const;
