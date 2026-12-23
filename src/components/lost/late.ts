/*
 * Everything the missing-page and error screens can do without for a moment, in one piece that
 * LateAdrift.tsx fetches on demand. Never import this file from anything a route loads up front.
 */
import { hanken, youngSerif } from "@/components/portal/fonts";

export { Sky, SpaceFox } from "./scene";
export { prefersStill } from "@/lib/painting/motion";
export const fonts = `${hanken.variable} ${youngSerif.variable}`;
