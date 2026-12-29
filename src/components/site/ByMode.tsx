// A picture with a day version and a night one (`<src>-day.webp`, `<src>-night.webp`), shown in the page's own mode
// (founder, 2026-12-28: a laptop or a phone on a light page is light too, on a dark page dark). Both are in the page
// and devices.css hides one: a hidden picture that waits for its place on screen (lazy) is not downloaded. The change
// at the light and dark button is live/by-mode.ts. What goes inside a MacFrame or a PhoneFrame is drawn with this.
import type { ComponentProps } from "react";

export const MODES = ["day", "night"] as const;

export default function ByMode({
  src,
  alt,
  ...img
}: Omit<ComponentProps<"img">, "src" | "loading"> & { src: string; alt: string }) {
  return MODES.map((when) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={when}
      {...img}
      src={`${src}-${when}.webp`}
      alt={alt}
      data-when={when}
      loading="lazy"
      decoding="async"
    />
  ));
}
