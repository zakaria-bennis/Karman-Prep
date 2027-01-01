/*
 * The portal type: Nunito for headings and big numbers (founder, 2026-12-30: "very easy to read, very
 * straightforward, nothing too flashy"), Hanken Grotesk for everything else, Caveat for handwritten tutor notes,
 * Fredoka for buying hours and celebrations (founder, 2026-11-17: "a nicer font" for a "fun, engaging,
 * point-of-payment page").
 */
import { FACE } from "@/components/shared/web-fonts";

/** Class names that register the portal's font variables on an element. */
export const portalFontVars = `${FACE.hanken} ${FACE.heading} ${FACE.caveat} ${FACE.fredoka}`;
