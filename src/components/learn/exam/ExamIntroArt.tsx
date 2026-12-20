// The four small pictures on the Exams page's first-visit card, drawn in code (founder, 2026-12-19:
// no generic line icons, more color). Their colors are fixed, so they read the same by day and by
// night; their movement is in exam-intro.module.css.
import s from "./exam-intro.module.css";

const Art = ({ children }: { children: React.ReactNode }) => (
  <svg className={s.art} viewBox="0 0 96 64" width="96" height="64" aria-hidden="true">
    {children}
  </svg>
);

/** One module leads to an easier or a harder one: the exam adapts. */
export const AdaptiveArt = () => (
  <Art>
    <path
      d="M16 32H40M40 32C56 32 54 14 76 14M40 32C56 32 54 50 76 50"
      fill="none"
      stroke="#4c8df6"
      strokeOpacity="0.45"
      strokeWidth="4"
      strokeLinecap="round"
    />
    <path
      data-part="route"
      pathLength="1"
      d="M16 32H40C56 32 54 14 76 14"
      fill="none"
      stroke="#4c8df6"
      strokeWidth="4"
      strokeLinecap="round"
    />
    <circle cx="16" cy="32" r="8" fill="#4c8df6" />
    <circle cx="42" cy="32" r="6" fill="#8e6be8" />
    <circle cx="78" cy="50" r="7" fill="#f9b548" />
    <circle data-part="pick" cx="78" cy="14" r="8" fill="#38a47b" />
    <path
      d="M74.500 14l2.500 2.500 4.500-5"
      fill="none"
      stroke="#fff"
      strokeWidth="2.200"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Art>
);

/** Many skills in one sitting, and the weakest of them picked out. */
export const SkillsArt = () => (
  <Art>
    {(
      [
        [8, 40, "#4c8df6"],
        [25, 52, "#38a47b"],
        [42, 20, "#f0716a"],
        [59, 46, "#8e6be8"],
        [76, 34, "#f9b548"],
      ] as const
    ).map(([x, h, fill], i) => (
      <rect
        key={x}
        data-part="bar"
        style={{ animationDelay: `${120 + i * 50}ms` }}
        x={x}
        y={60 - h}
        width="12"
        height={h}
        rx="6"
        fill={fill}
      />
    ))}
    <circle cx="48" cy="26" r="11" fill="none" stroke="#f0716a" strokeWidth="2.500" />
  </Art>
);

/** The predicted score, moving up with each exam. */
export const ScoreArt = () => (
  <Art>
    <path d="M6 54L28 40L46 46L84 14V60H6Z" fill="#38a47b" fillOpacity="0.2" />
    <path
      data-part="line"
      pathLength="1"
      d="M6 54L28 40L46 46L84 14"
      fill="none"
      stroke="#38a47b"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="28" cy="40" r="4" fill="#38a47b" />
    <circle cx="46" cy="46" r="4" fill="#38a47b" />
    <circle cx="84" cy="14" r="10" fill="#f9b548" fillOpacity="0.35" />
    <circle cx="84" cy="14" r="6" fill="#f9b548" />
  </Art>
);

/** Seven days, three of them with an exam. */
export const WeekArt = () => (
  <Art>
    {[0, 1, 2, 3, 4, 5, 6].map((day) => {
      const on = day === 1 || day === 3 || day === 6;
      return (
        <rect
          key={day}
          x={3 + day * 13}
          y={on ? 12 : 22}
          width="10"
          height={on ? 44 : 34}
          rx="5"
          fill="#8e6be8"
          fillOpacity={on ? 1 : 0.28}
        />
      );
    })}
  </Art>
);
