// The light and dark button, on the website and in every portal (founder, 2026-12-28: one small button in place of the
// wide toggle). It shows a sun by day and a moon by night, and a press plays the change from a film he sent, in a third
// of a second: the sun grows and goes black, its rays catch fire and are drawn in, and it comes out as the crescent.
// This is only the drawing: one number, --switch-sky (0 day, 1 night), moves in CSS and every part is drawn from it
// (sunMoonSwitch.module.css). So it stands right before any script runs, and a press half way turns it round.
// `toggle` is the portals' (founder, 2026-12-31: "more like a toggle between night and day. We had this before"): the
// knob crosses a day and a night sky from the sun to the moon, in the size of the green toggles beside it.
// The website's own script works it there (ShellBehaviour.tsx); in the portals, SkySwitch does.
import type { ButtonHTMLAttributes } from "react";
import s from "./sunMoonSwitch.module.css";

/** One ray, from its foot to its tip, and seven more, in the film's own points. */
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
  toggle?: boolean;
}

const Sky = () => (
  <>
    <i className={s.face} />
    <i className={s.halo} />
    <svg className={s.rays} viewBox="-100 -100 200 200" aria-hidden="true">
      {rays(55, 67)}
    </svg>
    <i className={s.sun} />
    <i className={s.moon} />
    <i className={s.flash} />
  </>
);

export function SunMoonSwitch({ dark, toggle, className = "", ...rest }: SunMoonSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark ?? true}
      data-to={dark === undefined ? undefined : dark ? "dark" : "light"}
      className={`${s.switch} ${toggle ? s.toggle : ""} ${className}`}
      {...rest}
    >
      {toggle ? (
        <>
          <span className={s.track} aria-hidden="true">
            <i className={s.stars} />
          </span>
          <svg className={s.sunWaits} viewBox="-60 -60 120 120" aria-hidden="true">
            <circle r="21" />
            {rays(37, 47)}
          </svg>
          <svg className={s.moonWaits} viewBox="-60 -60 120 120" aria-hidden="true">
            <path d="M6 -47A47 47 0 1 0 47 6A42 42 0 0 1 6 -47Z" />
          </svg>
          <span className={s.knob} aria-hidden="true">
            <Sky />
          </span>
        </>
      ) : (
        <Sky />
      )}
    </button>
  );
}
