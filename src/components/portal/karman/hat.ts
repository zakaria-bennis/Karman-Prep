// A hat on Karman's head: the same solids the other characters wear (components/portal/animals/brims.ts), set on the points
// of his own head, so that it turns, tips and leans with him. His face is not touched. Only his ears lean out to make room.
import { NO_LAG, type Fit, type MakeHat, type Worn } from "../animals/kinds";
import { turning } from "../animals/solid";
import { face, type Swing } from "./face";
import { REST, type Pose } from "./pose";

const FIT: Pick<Fit, "hat"> = {
  hat: { at: [0, -53, -6], tip: 9, lean: -4, wide: 0.86, brim: 32 },
};
/** How far each ear leans out under a hat, in degrees. */
const ASIDE = 16;

export const hatted = (p: Pose): Pose => ({ ...p, earL: p.earL + ASIDE, earR: p.earR + ASIDE });

/** The hat as his head is held now. `id` names the clip of his head's outline (`${id}skull`). */
export const hatOn = (make: MakeHat, p: Pose, id: string, swing: Swing = [0, 0]): Worn =>
  make({
    turn: turning(p.yaw, p.pitch),
    lag: { ...NO_LAG, hat: swing[0] + swing[1] },
    id,
    fit: FIT,
  });

/** His everyday face under a hat, for FaceArt.tsx. */
export const restingIn = (make: MakeHat, id: string) => ({
  parts: face(hatted(REST)),
  hat: { id, worn: hatOn(make, REST, id) },
});
