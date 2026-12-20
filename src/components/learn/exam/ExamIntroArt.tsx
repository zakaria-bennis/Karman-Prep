// The four small pictures on the Exams page's first-visit card. Each is a small copy of something the
// student meets in Karman itself (founder, 2026-12-19: the pictures must reflect the portal and say
// what the words under them say): the exam's own modules, the Library's level bars, the Progress
// page's score line with its exam points, and a week of days. Styles are in exam-intro.module.css.
import s from "./exam-intro.module.css";

/** Module 1, then the harder or the easier Module 2. */
export const AdaptiveArt = () => (
  <div className={`${s.art} ${s.route}`} aria-hidden="true">
    <span className={s.chip}>Module 1</span>
    <svg viewBox="0 0 28 44" width="28" height="44">
      <path
        d="M2 22H10C18 22 14 8 26 8M10 22C18 22 14 36 26 36"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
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

/** Three skills with the Library's level bars, the weakest first. */
export const SkillsArt = () => (
  <div className={`${s.art} ${s.skills}`} aria-hidden="true">
    {(
      [
        ["Linear equations", 1],
        ["Commas", 2],
        ["Main idea", 3],
      ] as const
    ).map(([name, level]) => (
      <span key={name} className={s.skill} data-weak={level === 1 || undefined}>
        <span>{name}</span>
        <span className={s.pips} data-level={level}>
          {[1, 2, 3].map((n) => (
            <i key={n} data-on={level >= n || undefined} />
          ))}
        </span>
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
