// The school portal's buttons are the kit's: the main one, its quiet partner and the red one. `ON_SKY`
// is the quiet one beside a page's name, on the title's glass so it reads on the sky.
import { kit } from "@/components/portal-kit/kit";
import s from "./school.module.css";

export const GO = kit.go;
export const QUIET = kit.quiet;
export const DANGER = kit.danger;
export const ON_SKY = `${kit.quiet} ${s.onSky}`;
/** The class for a button's tone; `small` is the words of a rare thing (remove, cancel). */
export const BTN = { go: GO, quiet: QUIET, sky: ON_SKY, small: s.minor } as const;
export type BtnTone = keyof typeof BTN;
