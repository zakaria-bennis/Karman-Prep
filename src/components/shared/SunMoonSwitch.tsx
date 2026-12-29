// The light and dark button, on the website and in every portal (founder, 2026-12-28: one small button in place of the
// wide toggle). It shows a sun by day and a moon by night, and a press plays the change from a film he sent, in a third
// of a second: the sun grows and goes black, its rays catch fire and are drawn in, and it comes out as the crescent.
// This is only the drawing: one number, --switch-sky (0 day, 1 night), moves in CSS and every part is drawn from it
// (app/sun-moon-switch.css). So it stands right before any script runs, and a press half way turns it round.
// The website's own script works it there (ShellBehaviour.tsx); in the portals, SkySwitch does.
import type { ButtonHTMLAttributes } from "react";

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
}

export function SunMoonSwitch({ dark, className = "", ...rest }: SunMoonSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark ?? true}
      data-to={dark === undefined ? undefined : dark ? "dark" : "light"}
      className={`sky-switch ${className}`}
      {...rest}
    >
      <i className="sky-switch-face" />
      <i className="sky-switch-halo" />
      <svg className="sky-switch-rays" viewBox="-100 -100 200 200" aria-hidden="true">
        {rays(55, 67)}
      </svg>
      <i className="sky-switch-sun" />
      <i className="sky-switch-moon" />
      <i className="sky-switch-flash" />
    </button>
  );
}
