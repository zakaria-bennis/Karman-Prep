// The school portal's buttons are the kit's: the main one, and its quiet partner. `ON_SKY` is the
// quiet one beside a page's name, on the title's glass so it reads on the sky.
import { kit } from "@/components/portal-kit/kit";
import s from "./school.module.css";

export const GO = kit.go;
export const QUIET = kit.quiet;
export const ON_SKY = `${kit.quiet} ${s.onSky}`;
/** The class for a button's tone. */
export const BTN = { go: GO, ghost: QUIET, quiet: s.minor } as const;
