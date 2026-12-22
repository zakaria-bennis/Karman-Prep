// The four small pictures on the Exams page's first-visit card. Each is a small copy of something the
// student meets in Karman itself (founder, 2026-12-19: the pictures must reflect the portal and say
// what the words under them say): Module 1 deciding Module 2, the Reinforce rows from the end of an
// exam, the Progress page's score line with its exam points, and a week of days. Styles and the small
// movements are in exam-intro.module.css.
import s from "./exam-intro.module.css";

/** Module 1 is one set for everyone; how it went picks the harder or the easier Module 2. */
export const AdaptiveArt = () => (
  <div className={`${s.art} ${s.route}`} aria-hidden="true">
    <small>Module 1</small>
    <i />
    <small>Module 2</small>
    <span className={s.answers}>
      <i />
      <i />
      <i />
      <i data-miss />
    </span>
    <svg viewBox="0 0 28 50" width="32" height="56" preserveAspectRatio="none">
      <path
        pathLength="1"
        d="M1 25H9C17 25 13 11 27 11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M9 25C17 25 13 39 27 39"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
    <span className={s.fork}>
      <span className={s.chip} data-on>
        Harder
      </span>
      <span className={s.chip}>Easier</span>
    </span>
  </div>
);

/** The Reinforce rows from the end of an exam (ExamEnding.tsx): the skill, the points it cost, and
 *  the button, on the same red and orange tints. */
export const SkillsArt = () => (
  <div className={`${s.art} ${s.reinforce}`} aria-hidden="true">
    {(
      [
        ["Ratios", 40, "high"],
        ["Commas", 30, "mid"],
      ] as const
    ).map(([name, points, sev]) => (
      <span key={name} className={s.step} data-sev={sev}>
        <span>
          <b>{name}</b>
          <small>{points} points</small>
        </span>
        <span className={s.press}>Reinforce</span>
      </span>
    ))}
  </div>
);

/** The Progress page's score line: a point for each exam, the last one breathing. */
export const ScoreArt = () => (
  <svg className={`${s.art} ${s.score}`} viewBox="0 0 150 60" aria-hidden="true">
    <path d="M6 48L52 36L98 40L142 12V58H6Z" data-part="fill" />
    <path data-part="line" pathLength="1" d="M6 48L52 36L98 40L142 12" />
    <circle cx="52" cy="36" r="4" />
    <circle cx="98" cy="40" r="4" />
    <circle data-part="ring" cx="142" cy="12" r="9" />
    <circle cx="142" cy="12" r="4.500" />
  </svg>
);

/** A week of days, three of them with an exam. */
export const WeekArt = () => (
  <div className={`${s.art} ${s.days}`} aria-hidden="true">
    {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
      <span key={index} data-on={index === 1 || index === 3 || index === 5 || undefined}>
        {day}
      </span>
    ))}
  </div>
);
