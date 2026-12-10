// One option's background, full screen and fixed behind the page: a real photograph (options A and
// B) or the valley drawn in code (option C), in light or dark mode.
//   soft      the photograph slightly blurred, so the cards in front read as the subject
//   drift     a very slow push-in over a minute and a half, back and forth; never under reduced
//             motion (the device's, or the portal's own Settings switch, data-kp-still)
//   darkened  dark mode shows the day's picture graded to dusk, instead of a real night picture
import type { CSSProperties } from "react";
import styles from "./options.module.css";
import { OPTIONS, type SwitchValues } from "./options";
import { DAY, LAKE, NIGHT, RIDGES, VIEW, ridgePath, stars, type Palette } from "./valley";

type Props = Pick<SwitchValues, "o" | "mode" | "photo" | "motion" | "night">;

export default function Backdrop({ o, mode, photo, motion, night }: Props) {
  const option = OPTIONS[o];
  const dark = mode === "dark";
  const graded = dark && night === "darkened";
  const layer = [styles.layer, motion === "drift" && styles.drift, graded && styles.graded]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={styles.backdrop} data-mode={mode} aria-hidden="true">
      <div className={layer}>
        {option.kind === "photo" ? (
          // eslint-disable-next-line @next/next/no-img-element -- a dev page; the photograph as it is
          <img
            className={photo === "soft" ? `${styles.photo} ${styles.soft}` : styles.photo}
            src={dark && night === "real" ? option.night : option.day}
            alt=""
            style={
              {
                objectPosition: dark && night === "real" ? option.focus.night : option.focus.day,
              } as CSSProperties
            }
          />
        ) : (
          <Valley palette={dark && night === "real" ? NIGHT : DAY} soft={photo === "soft"} />
        )}
      </div>
      <div className={styles.veil} />
    </div>
  );
}

function Valley({ palette, soft }: { palette: Palette; soft: boolean }) {
  const night = palette === NIGHT;
  const [lx, ly] = palette.lightAt;
  return (
    <svg
      className={soft ? `${styles.valley} ${styles.soft}` : styles.valley}
      viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="pb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.sky[0]} />
          <stop offset="0.45" stopColor={palette.sky[1]} />
          <stop offset="0.7" stopColor={palette.sky[2]} />
        </linearGradient>
        <radialGradient id="pb-glow">
          <stop offset="0" stopColor={palette.light} stopOpacity={night ? 0.35 : 0.8} />
          <stop offset="1" stopColor={palette.light} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pb-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.haze} stopOpacity="0" />
          <stop offset="1" stopColor={palette.haze} stopOpacity={night ? 0.35 : 0.55} />
        </linearGradient>
        <linearGradient id="pb-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.lake[0]} />
          <stop offset="1" stopColor={palette.lake[1]} />
        </linearGradient>
      </defs>
      <rect width={VIEW.w} height={VIEW.h} fill="url(#pb-sky)" />
      {night &&
        stars().map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />
        ))}
      <circle cx={lx} cy={ly} r={night ? 170 : 260} fill="url(#pb-glow)" />
      <circle cx={lx} cy={ly} r={night ? 34 : 46} fill={palette.light} />
      {RIDGES.map((r, i) => (
        <g key={i}>
          {i === RIDGES.length - 1 && (
            <rect
              y={LAKE.top * VIEW.h}
              width={VIEW.w}
              height={(LAKE.bottom - LAKE.top) * VIEW.h + 40}
              fill="url(#pb-lake)"
            />
          )}
          <path d={ridgePath(r)} fill={palette.ridges[i]} />
          {/* the air between this ridge and the next: farther is paler */}
          {i < RIDGES.length - 1 && (
            <rect
              y={(r.base - 0.12) * VIEW.h}
              width={VIEW.w}
              height={0.2 * VIEW.h}
              fill="url(#pb-haze)"
            />
          )}
        </g>
      ))}
    </svg>
  );
}
