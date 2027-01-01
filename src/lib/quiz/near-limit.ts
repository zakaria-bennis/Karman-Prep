// An endless run on a limited plan (Free), close to its last question. Only then does the quiz ask, with an answer,
// whether it was the last one: asking costs the server another read of the plan and its count, and nobody else
// needs it.
import { z } from "zod";

/** How close counts as close. Wide, because the number the page holds can be older than another tab's answers. */
const NEAR = 20;

/** `left`: the plan's questions left when the page was read; null with no limit. */
export const nearLimit = (left: number | null | undefined, answeredHere: number) =>
  typeof left === "number" && left - answeredHere <= NEAR;

/** What the quiz says beside the answer itself. */
export const nearLimitSchema = z.object({ nearLimit: z.boolean().optional() });
