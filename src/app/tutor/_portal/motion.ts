"use client";

// The portal's moves, made with GSAP, which is fetched once the portal is quiet: nothing moves before a press. One asked
// for before it is here lands in its last state at once.
type Moves = Pick<
  typeof import("@/app/dashboard/student/_portal/homeworkMotion"),
  "arrive" | "finish"
>;

let moves: Moves | null = null;

/** Fetches them ahead of the first press. Safe to call more than once. */
export function preloadMotion() {
  import("@/app/dashboard/student/_portal/homeworkMotion").then(
    (m) => (moves = m),
    () => {
      // the pages work without them
    }
  );
}

/** A piece of work is finished: it slips away and the rows below rise into its place. */
export const finish: Moves["finish"] = (el, then, holds) =>
  moves ? moves.finish(el, then, holds) : then();

/** The pieces of a week come in from the side they were stepped toward. */
export const arrive: Moves["arrive"] = (root, from) => moves?.arrive(root, from);
