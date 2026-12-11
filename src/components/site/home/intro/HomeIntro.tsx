// The home page's intro (founder, 2026-12-11: "an insane looking intro to the actual homepage"): a cover
// over the whole page that plays for a few seconds, once per visit, then fades into the drawn valley's own
// opening, where the sun climbs as the mist drains (HomeValley.tsx) and the headline arrives (painted.css,
// claim-go). Its music is the arrival theme, on by default and soft; it starts with the visitor's first tap, or
// from "Play with sound" (IntroSound).
//
// Two concepts are here for the founder to choose between at /dev/intros; the home page plays A:
//   a  First light: night above the clouds, a line of light on the horizon, the sky warms, the name comes
//      into focus, the cloud rises.
//   b  Ink and wash: watercolour blooms on paper and the name is written over it in ink.
// When he has picked, delete the other one here and in HomeIntro.module.css.
//
// This is a server component: the pictures are in the page's own HTML and CSS, hidden unless the script in
// boot.ts (which also handles once per visit, reduced motion, Skip and the hand-off) puts them up, so the
// page's words never wait for it. Only the sound button needs the page's scripts.
import type { CSSProperties } from "react";
import { SITE } from "@/lib/marketing/site-copy";
import { INTRO_BOOT } from "./boot";
import IntroSound from "./IntroSound";
import s from "./HomeIntro.module.css";

/** A ragged bank of cloud in the mist's colour: soft noise, cut to a shape and blurred (as HeroLab's fog). */
function Fog({ seed }: { seed: number }) {
  const id = `ki-fog-${seed}`;
  return (
    <svg className={s.aFog}>
      <filter id={id} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.006 0.012" numOctaves="4" seed={seed} />
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.4 0 0 0 -0.5" result="shape" />
        <feFlood className={s.fogInk} />
        <feComposite in2="shape" operator="in" />
        <feGaussianBlur stdDeviation="9" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${id})`} />
    </svg>
  );
}

export default function HomeIntro() {
  const name = SITE.logo;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
      <div className={s.veil} data-intro="">
        <div className={`${s.art} ${s.a}`} aria-hidden="true">
          <i className={s.aStars} />
          <i className={s.aStars} />
          <div className={s.aDawn} />
          <div className={s.aSun} />
          <div className={s.aRay} />
          <p className={s.aWord}>
            {[...name].map((ch, i) => (
              <span key={i} style={{ "--i": i } as CSSProperties}>
                {ch}
              </span>
            ))}
          </p>
          <Fog seed={5} />
          <Fog seed={12} />
          <div className={s.aRise} />
          <div className={s.mist} />
        </div>
        <div className={`${s.art} ${s.b}`} aria-hidden="true">
          <svg className={s.bGrain}>
            <filter id="ki-grain" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="3" />
              <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.1 0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#ki-grain)" />
          </svg>
          <div className={`${s.bWash} ${s.bWash1}`} />
          <div className={`${s.bWash} ${s.bWash2}`} />
          <div className={`${s.bWash} ${s.bWash3}`} />
          <svg className={s.bWord} viewBox="0 0 640 180">
            <text x="320" y="130" textAnchor="middle">
              {name}
            </text>
          </svg>
          <div className={s.mist} />
        </div>
        <IntroSound
          className={`${s.pill} ${s.sound}`}
          labelOff={SITE["intro sound"]}
          labelOn={SITE["intro sound on"]}
        />
        <button type="button" className={`${s.pill} ${s.skip}`}>
          {SITE["intro skip"]}
        </button>
      </div>
    </>
  );
}
