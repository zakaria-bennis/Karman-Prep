// The light and dark switch, on the website and in every portal (founder, 2026-12-23): a copy, part for part, of a
// film he sent, played in under a second (2026-12-26: it took four, and felt slow). A clear glass knob, with the page
// showing through it and through the pill, crosses from the sun to the moon. The sun grows and goes
// black, its rays catch fire and are drawn in, it stands a moment in total eclipse with one last flash at the edge,
// and comes out as the crescent.
// This is only the drawing: one number, --switch-sky (0 day, 1 night), moves in CSS and every part is drawn from it
// (sunMoonSwitch.module.css). So it stands right before any script runs, and a press half way turns it round.
// The website's own script works it there (ShellBehaviour.tsx); in the portals, SkySwitch does.
import type { ButtonHTMLAttributes } from "react";
import s from "./sunMoonSwitch.module.css";

/** One ray, from its foot to its tip, and seven more. Every drawing here is 453 across: the film's own points. */
const rays = (foot: number, tip: number) =>
  Array.from({ length: 8 }, (_, i) => (
    <path key={i} d={`M0 ${-foot}V${-tip}`} transform={`rotate(${i * 45})`} />
  ));

export interface SunMoonSwitchProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "role" | "type"
> {
  /** Left out on the website, whose page says it (`data-mode`, before any script runs). */
  dark?: boolean;
}

export function SunMoonSwitch({ dark, className = "", ...rest }: SunMoonSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark ?? true}
      data-to={dark === undefined ? undefined : dark ? "dark" : "light"}
      className={`${s.switch} ${className}`}
      {...rest}
    >
      <span className={s.track} aria-hidden="true">
        <i className={s.day} />
        <i className={s.dusk} />
        <i className={s.night} />
      </span>
      <svg className={s.sunOutline} viewBox="-60 -60 120 120" aria-hidden="true">
        <circle r="21" />
        {rays(37, 47)}
      </svg>
      <svg className={s.moonOutline} viewBox="-60 -60 120 120" aria-hidden="true">
        <path d="M6 -47A47 47 0 1 0 47 6A42 42 0 0 1 6 -47Z" />
      </svg>
      <span className={s.knob} aria-hidden="true">
        <span className={s.lens}>
          <i className={s.day} />
          <i className={s.dusk} />
          <i className={s.night} />
        </span>
        <i className={s.sheen} />
        <i className={s.rim} />
        <i className={s.halo} />
        <svg className={s.rays} viewBox="-100 -100 200 200">
          {rays(55, 67)}
        </svg>
        <i className={s.sun} />
        <i className={s.moon} />
        <i className={s.flash} />
      </span>
    </button>
  );
}
