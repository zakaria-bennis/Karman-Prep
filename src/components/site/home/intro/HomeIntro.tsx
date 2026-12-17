// The home page's intro (founder, 2026-12-11: "an insane looking intro to the actual homepage"; this one is
// his pick of the logo drafts, 2026-12-17: "Yes, build them"; the drafts are in
// Karman-Prep-ops/finish-1217/logo-motion). Night above the clouds; the letters of the logo fall one by one
// as the dawn rises under them; the fox lands on the a and the whole word feels it; his ears flick and he
// blinks; then the logo flies to its place in the header while the sky gives way to the valley's own
// opening (SiteValley.tsx), and the header and the headline arrive (painted.css, claim-go). Dark mode keeps
// a night sky lit by the moon. It plays once per visit and is silent.
//
// This is a server component: the pictures are in the page's own HTML and CSS, hidden unless the script in
// boot.ts (which also handles once per visit, reduced motion, Skip, the wait for the valley and the flight
// to the header) puts them up, so the page's words never wait for it and Skip works before the page's
// scripts arrive. The logo is the site's own (KarmanLogo); each of its pieces moves by CSS
// (HomeIntro.module.css, logoMotion.module.css).
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import m from "@/components/shared/logoMotion.module.css";
import { SITE } from "@/lib/marketing/site-copy";
import { INTRO_BOOT, INTRO_PAGE_STYLE } from "./boot";
import { CLOUD_ROW_OPACITY, CLOUDS, type CloudSeed } from "./clouds";
import s from "./HomeIntro.module.css";

/** A bank of cloud seen from above: overlapping rounds, torn at the edges by noise, lit from the horizon.
 *  Its two colours come from the sky's mode (HomeIntro.module.css, --c4a and the rest). */
function Clouds({ seed }: { seed: CloudSeed }) {
  return (
    <svg
      className={`${s.fog} ${s[`f${seed}`]}`}
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMin slice"
    >
      <defs>
        <linearGradient
          id={`ki-g${seed}`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          x2="0"
          y1="60"
          y2="470"
        >
          <stop style={{ stopColor: `var(--c${seed}a)` }} />
          <stop offset="1" style={{ stopColor: `var(--c${seed}b)` }} />
        </linearGradient>
        <filter id={`ki-f${seed}`} x="-10%" y="-20%" width="120%" height="130%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.008 0.014"
            numOctaves="4"
            seed={seed}
            result="t"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="t"
            scale="110"
            xChannelSelector="R"
            yChannelSelector="G"
          />
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <g fill={`url(#ki-g${seed})`} filter={`url(#ki-f${seed})`}>
        {CLOUDS[seed].map((row, r) =>
          row.split(",").map((round, i) => {
            const [cx, cy, rx, ry] = round.split(" ");
            return (
              <ellipse
                key={`${r}-${i}`}
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                opacity={CLOUD_ROW_OPACITY[r]}
              />
            );
          })
        )}
        <rect x="-100" y="400" width="1800" height="700" />
      </g>
    </svg>
  );
}

export default function HomeIntro() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: INTRO_PAGE_STYLE }} />
      <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
      <div className={s.veil} data-intro="">
        <div className={s.sky} aria-hidden="true">
          <i className={s.stars} />
          <div className={s.dawn} />
          <div className={s.sun} />
          <Clouds seed={4} />
          <Clouds seed={9} />
          <Clouds seed={12} />
          <div className={s.night} />
        </div>
        <div className={`${s.fly} ${m.parts} ${m.hopper}`} id="ki-fly" aria-hidden="true">
          <KarmanLogo tone="site" />
        </div>
        <button type="button" className={s.skip}>
          {SITE["intro skip"]}
        </button>
      </div>
    </>
  );
}
