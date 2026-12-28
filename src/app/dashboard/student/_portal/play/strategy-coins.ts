// A strategy quiz's coins, once its last question is answered (actionFinishStrategy grades it): asked for a
// few times, so a connection that drops for a moment costs nothing. Asking again is safe: the server banks
// a skill's quiz once a day, and `ask` names this finish, so one it paid already is answered with what it paid.
import { actionFinishStrategy } from "@/app/learn/play-actions";

type Asked = Parameters<typeof actionFinishStrategy>[0];
export type StrategyCoins = Extract<Awaited<ReturnType<typeof actionFinishStrategy>>, { ok: true }>;

/** How long before each ask after the first. */
const AGAIN_MS = [1500, 4000];

/** The coins; "refused" when Karman answered and would not pay them; null when it could not be reached. */
export async function bankStrategy(
  asked: Asked
): Promise<StrategyCoins["value"] | "refused" | null> {
  for (let tries = 0; ; tries++) {
    const r = await actionFinishStrategy(asked).catch(() => null);
    if (r?.ok) return r.value;
    if (tries === AGAIN_MS.length) return r ? "refused" : null;
    await new Promise((go) => setTimeout(go, AGAIN_MS[tries]));
  }
}
