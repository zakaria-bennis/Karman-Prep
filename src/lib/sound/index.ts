// Karman's sounds, by the moment they belong to. What each one is and when it fires is in
// catalog.ts; the switches that silence them are in engine.ts. Hear them all at /dev/sounds.
import { buzz, play, playCoins, setSound, setSoundKinds, setSoundVolume } from "./engine";

export { buzz, play, playCoins, setSound, setSoundKinds, setSoundVolume };
export { quizSoundsEnabled, setQuizSounds, subscribeQuizSounds } from "./quiz-switch";
export type { SoundId } from "./catalog";

/** A button, row or switch pressed. */
export const tap = () => play("tap");
/** Moving to another page from the menu. */
export const tab = () => play("tab");
/** A card turning over. */
export const flip = () => play("flip");
/** Something large opening. A `rate` under 1 makes it slower and lower, over 1 quicker. */
export const sweep = (rate = 1) => play("sweep", { rate });
/** A small good thing. */
export const notice = () => play("notice");
/** An action completed. */
export const success = () => play("success");

/** One coin landing in the counter: each a little higher than the one before, a fifth at most. */
export const coin = (step = 0) =>
  play("coin", { rate: 2 ** (Math.max(0, Math.min(step, 14)) / 24) });
/** An exam's score climbing: one tick, higher as it rises (`share` runs 0 to 1). */
export const count = (share: number) =>
  play("count", { rate: 2 ** Math.max(0, Math.min(1, share)) });
/** An exam's score landing on its final number, `after` seconds from now. */
export const landed = (after = 0) => play("landed", { delay: after });
