// The light and dark switch, on the website and in every portal (founder, 2026-12-23, from a film he chose): a glass
// knob that slides from the sun to the moon. On its way the sun draws in its rays, passes through a total eclipse,
// and comes out as the crescent; pressed again, or half way, it goes back the same way.
// It has no code of its own: one number, --sky (0 day, 1 night), moves in CSS and every part is drawn from it
// (sunMoonSwitch.module.css). So it stands right before any script runs, and a press half way turns it round.
import type { ButtonHTMLAttributes } from "react";
import s from "./sunMoonSwitch.module.css";

const RAYS = Array.from({ length: 8 }, (_, i) => (
  <path key={i} d="M12 5.600V2.200" transform={`rotate(${i * 45} 12 12)`} />
));

export function SunMoonSwitch({
  dark,
  className = "",
  ...rest
}: {
  /** Left out on the website, whose page says it (`data-mode`, before any script runs). */
  dark?: boolean;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "role" | "type">) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark ?? true}
      data-dark={dark || undefined}
      className={`${s.switch} ${className}`}
      {...rest}
    >
      <svg className={s.day} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="3.6" />
        {RAYS}
      </svg>
      <svg className={s.night} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19.800 14.400A8.400 8.400 0 1 1 10.200 4.200a7 7 0 0 0 9.600 10.200Z" />
      </svg>
      <span className={s.knob} aria-hidden="true">
        <svg className={s.rays} viewBox="0 0 24 24">
          {RAYS}
        </svg>
        <i className={s.glow}>
          <i className={s.light} />
        </i>
        <i className={s.disc} />
        <i className={s.flash} />
      </span>
    </button>
  );
}
