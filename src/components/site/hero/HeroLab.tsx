// The opening of the SAT Program page and of the Private tutoring page (founder's pick, 2026-11-13).
// The valley rests behind it (SiteValley.tsx). The headline starts hidden in fog, which
// clears off it to either side in about two seconds, and each word warms as the light reaches it. The fog
// takes the colour of the hour: warm white by day, blue-grey by night.
// It plays from the page's styles alone, over the valley's photograph, which is there from the first paint. It
// used to wait for the page's code: eight seconds without a headline on a slow phone (found 2026-12-23).
import type { CSSProperties, ReactNode } from "react";
import { Arrow } from "@/components/site/parts";

/** One bank of fog: soft noise, coloured by the page's mode (hero.css sets flood-color). */
function Fog({ seed }: { seed: number }) {
  const id = `hx-fog-${seed}`;
  return (
    <svg className="hx-fog" aria-hidden="true">
      <filter id={id} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.007 0.013" numOctaves="5" seed={seed} />
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.4 0 0 0 -0.5" result="shape" />
        <feFlood className="hx-fog-ink" />
        <feComposite in2="shape" operator="in" />
        <feGaussianBlur stdDeviation="9" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${id})`} />
    </svg>
  );
}

export default function HeroLab({
  page,
  headline,
  primary,
  secondary,
  children,
}: {
  page: "program" | "private";
  headline: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  /** Shown under the buttons (the Program page's promise switch). */
  children?: ReactNode;
}) {
  return (
    <section className="pg-hero hx" data-page={page} id="top">
      <div className="mist" aria-hidden="true" />
      <div className="pg-in">
        <div className="hx-say">
          <h1 aria-label={headline}>
            {headline.split(" ").map((word, i) => (
              <span
                key={`${word}${i}`}
                className="hx-w"
                aria-hidden="true"
                data-num={/\d/.test(word) || undefined}
                style={{ "--i": i } as CSSProperties}
              >
                {word}{" "}
              </span>
            ))}
            <span className="hx-fogs" aria-hidden="true">
              <Fog seed={4} />
              <Fog seed={11} />
            </span>
          </h1>
          <div className="hx-go">
            <a className="btn" href={primary.href}>
              <span className="lb">{primary.label}</span>
              <span className="go">
                <Arrow />
              </span>
            </a>
            <a className="more" href={secondary.href}>
              {secondary.label}
            </a>
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}
