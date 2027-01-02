// A picture with a day version and a night one (`<src>-day.webp`, `<src>-night.webp`), shown in the page's own mode
// (founder, 2026-12-28: a laptop or a phone on a light page is light too, on a dark page dark). Both are in the page
// and devices.css hides one: a hidden picture that waits for its place on screen (lazy) is not downloaded. The change
// at the light and dark button is live/by-mode.ts. What goes inside a MacFrame or a PhoneFrame is drawn with this.
import type { ComponentProps } from "react";

export const MODES = ["day", "night"] as const;

/** A second, narrower file of the same picture (`<src>-narrow-day.webp`), for a screen with fewer dots. */
export interface Narrow {
  /** How wide the two files are, in dots: the narrow one, then the full one. */
  wide: readonly [narrow: number, full: number];
  /** How wide the picture stands on the page, as in an img's `sizes`. */
  sizes: string;
}
export const srcSetOf = (src: string, when: string, { wide }: Narrow) =>
  `${src}-narrow-${when}.webp ${wide[0]}w, ${src}-${when}.webp ${wide[1]}w`;

export default function ByMode({
  src,
  alt,
  narrow,
  ...img
}: Omit<ComponentProps<"img">, "src" | "srcSet" | "sizes" | "loading"> & {
  src: string;
  alt: string;
  narrow?: Narrow;
}) {
  return MODES.map((when) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={when}
      {...img}
      {...(narrow && { srcSet: srcSetOf(src, when, narrow), sizes: narrow.sizes })}
      src={`${src}-${when}.webp`}
      alt={alt}
      data-when={when}
      loading="lazy"
      decoding="async"
    />
  ));
}
