// The seam of the Library's split sky (splitSky.ts), as the plane a thing on the stage is cut by. The seam is a line
// on the picture. The book, the observatory and their lights stand at depths of their own, in front of a camera that
// sees in perspective: a thing nearer the camera looks further from the middle than it is. A plane standing straight
// up from the line, as these planes once did, was right only while the seam ran through the middle. Leaning under the
// mouse, dragged or sliding over, it cut whatever stood in front of the picture a little past the line, so that half's
// things showed over the seam's light. The right plane passes through the camera's eye and the line: seen from the eye
// it is the line itself, at every depth.

/** A cutting plane as three.js keeps one: a point p is kept when normal · p + constant >= 0. */
export interface Cut {
  normal: [number, number, number];
  constant: number;
}

/** The plane that keeps one side of the seam. `seam` is the line's normal on the picture and `slid` how far the line
 *  has slid along it (the line is where seam · p = slid, at depth 0); `eye` is how far the camera stands from the
 *  picture, on the stage's own axis, looking straight at it. `side` is 1 for the half the normal points to (Math) and
 *  -1 for the other (Reading and Writing). */
export function seamCut(
  seam: readonly [number, number],
  slid: number,
  eye: number,
  side: 1 | -1
): Cut {
  // through the eye (0, 0, eye) and the line: seam · p + (slid / eye) · depth = slid
  const lean = eye > 0 ? slid / eye : 0;
  const k = side / Math.hypot(seam[0], seam[1], lean);
  return { normal: [seam[0] * k, seam[1] * k, lean * k], constant: -slid * k };
}
