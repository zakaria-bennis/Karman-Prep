// An endless run on a limited plan (Free). Only there does the quiz ask, with an answer, whether it was the last one:
// asking costs the server another read of the plan and its count, and nobody else needs it. Asked every time: the
// number the page holds can be far older than the answers (blind test, 2027-01-01: "50 left" with none left).

/** `left`: the plan's questions left when the page was read; null with no limit. */
export const hasLimit = (left: number | null | undefined) => typeof left === "number";
