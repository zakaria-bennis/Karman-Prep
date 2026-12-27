// What a signed-in student holds in Rewards (coins, things to wear, passes), as it stands now, kept
// for as long as the portal is open. The Rewards tab is taken down whenever another tab opens, and
// the page's own data is only as fresh as its last load: without this, coming back to Rewards showed
// the coins and the things from before the last box was opened.
import type { PortalData } from "@/lib/portal/data";

type Rewards = PortalData["rewards"];
export type Held = { coins: number; owned: string[]; passes: Record<string, number> };

/** The page data the kept things belong to: data read again from the server starts afresh. */
let from: Rewards | null = null;
let held: Held | null = null;

/** What the student holds now: what was kept since `real` was read, or `real` itself. */
export const heldNow = (real: Rewards): Held =>
  from === real && held ? held : { coins: real.coins, owned: real.owned, passes: real.passes };

/** Puts coins back that were taken for something the server then refused, even when Rewards has been
 *  left since. Page data read again from the server never had them taken. */
export function giveBack(real: Rewards, coins: number): void {
  if (from === real && held) held = { ...held, coins: held.coins + coins };
}

/** Keeps what changed, for the next time Rewards opens. */
export function keepHeld(real: Rewards, changed: Partial<Held>): void {
  held = { ...heldNow(real), ...changed };
  from = real;
}
