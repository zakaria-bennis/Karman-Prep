// Which way a skill went (founder, 2026-12-23: he picked this over a lane of arrows and a trail of light). The
// whole pill is a racing game's speed pad: three bands of light, each pointing the way, sweep through it
// behind the words, and a small double arrow stays beside the level's name. Down, it all runs the other way,
// slower. With less motion asked for, only the double arrow shows.
import a from "./waySweep.module.css";

type Way = "up" | "down";

export function Sweep({ way }: { way: Way }) {
  return (
    <span className={a.sweep} data-way={way} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function Rank({ way }: { way: Way }) {
  return (
    <svg className={a.rank} data-way={way} viewBox="0 0 22 24" aria-hidden="true">
      <path d="M3 10.5 11 3.5l8 7" />
      <path d="M3 20.5 11 13.5l8 7" />
    </svg>
  );
}
