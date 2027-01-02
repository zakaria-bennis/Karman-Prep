// The five small drawings between what we do and what the student does (ProgramSections.tsx): the live class,
// the practice test, the homework, the SAT they all take together, and the report a parent gets. Each is the thing itself. They stand
// still and stir once when their row comes on screen (program-page.css).

const SKIN = ["#f0c39c", "#a56a43", "#d99b6c", "#7c4a30", "#f4d0ad", "#c0835a"];
const HAIR = ["#3a2418", "#17121a", "#8a4f24", "#14101a", "#c98f4a", "#2a1a14"];
const WEAR = ["#5b86d6", "#e08a4c", "#6fb08d", "#c96f7f", "#8c78c9", "#e0b14a"];

/** A live class on a laptop: the tutor writing on the board, and the class of six under it. */
export function ClassArt() {
  return (
    <svg viewBox="0 0 120 92" aria-hidden="true" className="pgm-art">
      <path d="M14 8h92a6 6 0 0 1 6 6v58H8V14a6 6 0 0 1 6-6z" fill="#23263c" />
      <path d="M13 13h94v54H13z" fill="#f6efe1" />
      <path d="M2 72h116l-5 9a5 5 0 0 1-4 2H11a5 5 0 0 1-4-2z" style={{ fill: "var(--dv-body)" }} />
      <path d="M2 72h116l-1.500 3H3.500z" style={{ fill: "var(--dv-edge)" }} />
      <path d="M13 13h94v31H13z" fill="#2f6250" />
      <path
        className="pgm-chalk"
        d="M21 36l12-9 9 5 13-13"
        fill="none"
        stroke="#fdf6e6"
        strokeWidth="2.400"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
      />
      <g className="pgm-tutor">
        <path d="M76 44c0-8 5-11 11-11s11 3 11 11z" fill="#4d6fb8" />
        <path d="M83 33.500l4 4 4-4-1-4h-6z" fill="#d99b6c" />
        <circle cx="87" cy="25" r="6.800" fill="#d99b6c" />
        <path
          d="M79.600 26c-1-9 4-11.500 8-11.500s8 3 7 11c-1-4-3-6-6-6.500-4 0-7 2-9 7z"
          fill="#2c1a14"
        />
        <path d="M77 40L62 27" stroke="#4d6fb8" strokeWidth="5" strokeLinecap="round" />
        <circle cx="61" cy="26" r="2.700" fill="#d99b6c" />
      </g>
      {SKIN.map((c, i) => (
        <g key={c} transform={`translate(${14.5 + i * 15.5} 46)`}>
          <rect width="13.500" height="19" rx="2.500" fill={i % 2 ? "#efe6d6" : "#e9dcc6"} />
          <path d="M1.800 19c0-5 2.200-6.500 5-6.500s5 1.500 5 6.500z" fill={WEAR[i]} />
          <circle cx="6.800" cy="8" r="3.900" fill={c} />
          <path
            d="M2.600 8.500C2 3.500 4.600 2.600 6.800 2.600S11.600 3.500 11 8.500c-.8-2.500-2-3.500-4.200-3.500S3.400 6 2.600 8.500z"
            fill={HAIR[i]}
          />
        </g>
      ))}
    </svg>
  );
}

/** A practice test, an hour on the clock beside it: the bubbles fill in. */
export function TestArt() {
  return (
    <svg viewBox="0 0 120 92" aria-hidden="true" className="pgm-art">
      <ellipse cx="58" cy="86" rx="46" ry="4" fill="#0c0e20" opacity="0.28" />
      <path d="M22 12l52-5 6 73-52 5z" fill="#d9cdb6" />
      <path d="M20 8h52v74H20z" fill="#fbf5e8" />
      <path d="M27 17h26M27 22h34" stroke="#8b8494" strokeWidth="2.600" strokeLinecap="round" />
      {[0, 1, 2, 3].map((r) => (
        <g key={r} transform={`translate(28 ${32 + r * 11.5})`}>
          {[0, 1, 2, 3].map((c) => (
            <circle
              key={c}
              cx={4 + c * 10.5}
              cy="4"
              r="3.400"
              fill="none"
              stroke="#6d6678"
              strokeWidth="1.300"
            />
          ))}
          <circle
            className="pgm-dot"
            style={{ "--i": r } as React.CSSProperties}
            cx={4 + [1, 3, 0, 2][r] * 10.5}
            cy="4"
            r="3.900"
            fill="#4a3528"
          />
        </g>
      ))}
      <g transform="translate(90 34)">
        <path d="M-4-24h8v6h-8z" fill="#8b929f" />
        <circle r="19" fill="#c4622f" />
        <circle r="15" fill="#fffaf0" />
        <path
          d="M0-11v2M0 9v2M-11 0h2M9 0h2"
          stroke="#4a4452"
          strokeWidth="1.600"
          strokeLinecap="round"
        />
        <path
          className="pgm-hand"
          d="M0 0V-9.500"
          stroke="#23263c"
          strokeWidth="2.400"
          strokeLinecap="round"
        />
        <path d="M0 0l5 3" stroke="#23263c" strokeWidth="2.400" strokeLinecap="round" />
        <circle r="1.800" fill="#23263c" />
      </g>
    </svg>
  );
}

/** Homework: a notebook with yesterday's miss circled and today's answer written under it. */
export function HomeworkArt() {
  return (
    <svg viewBox="0 0 120 92" aria-hidden="true" className="pgm-art">
      <ellipse cx="60" cy="85" rx="48" ry="4.500" fill="#0c0e20" opacity="0.28" />
      <path d="M14 14h82a5 5 0 0 1 5 5v60a5 5 0 0 1-5 5H14z" fill="#7a5a44" />
      <path d="M20 10h76v68H20z" fill="#fdf8ec" />
      <path d="M26 26h64M26 38h64M26 50h64M26 62h64" stroke="#e6d8c3" strokeWidth="1.200" />
      <path d="M31 10v68" stroke="#e7a79a" strokeWidth="1.200" />
      {[18, 30, 42, 54, 66].map((y) => (
        <path
          key={y}
          d={`M23 ${y}c-9-1-10 6-3 6`}
          fill="none"
          stroke="#a9b0bf"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
      <text x="38" y="35" className="pgm-hand-write" fill="#4a4452">
        2x = 14
      </text>
      <text x="38" y="47" className="pgm-hand-write" fill="#4a4452">
        x = 12
      </text>
      <path
        d="M35 41c8-6 34-5 35 2s-32 9-36 3c-1-2 0-4 3-6"
        fill="none"
        stroke="#cf4a36"
        strokeWidth="1.800"
        strokeLinecap="round"
      />
      <text x="38" y="62" className="pgm-hand-write pgm-fix" fill="#1f7a55">
        x = 7
      </text>
      <path
        className="pgm-fix"
        d="M66 57l4 4 8-9"
        fill="none"
        stroke="#1f7a55"
        strokeWidth="2.600"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g className="pgm-pencil">
        <path d="M78 74l24-30 8 6.500-24 30z" fill="#f0b540" />
        <path d="M78 74l24-30 2.800 2.200-24 30z" fill="#ffd274" />
        <path d="M102 44l4-5 8 6.500-4 5z" fill="#d97b78" />
        <path d="M78 74l8 6.500-11 4z" fill="#f2d3a8" />
        <path d="M75.800 81.500l-1 3 3.200-1.200z" fill="#2a2530" />
      </g>
    </svg>
  );
}

/** One tutor and one date: the leaf of the calendar with the SAT ringed on it. */
export function SatArt({ month, day }: { month: string; day: string }) {
  return (
    <svg viewBox="0 0 120 92" aria-hidden="true" className="pgm-art">
      <ellipse cx="60" cy="86" rx="42" ry="4.500" fill="#0c0e20" opacity="0.28" />
      <path d="M26 18h70v66H26z" fill="#d9cdb6" />
      <path d="M23 14h70v68H23z" fill="#fdf8ec" />
      <path d="M23 14h70v19H23z" fill="#c6533c" />
      <path d="M36 8v11M80 8v11" stroke="#e8eaf1" strokeWidth="4" strokeLinecap="round" />
      <text x="58" y="28.500" className="pgm-leaf-m" fill="#fff6ea">
        {month}
      </text>
      <text x="58" y="67" className="pgm-leaf-d" fill="#2a2530">
        {day}
      </text>
      <path
        className="pgm-ring"
        d="M40 45c9-9 33-8 37 5s-9 24-22 23-22-10-19-21c1-4 5-8 11-10"
        fill="none"
        stroke="#4a3528"
        strokeWidth="2.800"
        strokeLinecap="round"
        pathLength="1"
      />
    </svg>
  );
}

/** The parent's phone: the climbing score, the day's work ticked and the tutor's note under it. */
export function ReportArt() {
  return (
    <svg viewBox="0 0 120 92" aria-hidden="true" className="pgm-art">
      <ellipse cx="60" cy="87" rx="30" ry="3.500" fill="#0c0e20" opacity="0.28" />
      <path
        d="M43 3h34a7 7 0 0 1 7 7v70a7 7 0 0 1-7 7H43a7 7 0 0 1-7-7V10a7 7 0 0 1 7-7z"
        fill="#c4622f"
      />
      <path
        d="M44 6h32a5 5 0 0 1 5 5v68a5 5 0 0 1-5 5H44a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5z"
        style={{ fill: "var(--dv-screen)" }}
      />
      <path d="M54 9h12a1.800 1.800 0 0 1 0 3.600H54A1.800 1.800 0 0 1 54 9z" fill="#0c0e18" />
      <path d="M43 17h34v24H43z" style={{ fill: "var(--dv-pane)" }} />
      <path
        className="pgm-chalk"
        d="M46 37l7-4 6 1.500 7-8 7-5.500"
        fill="none"
        style={{ stroke: "var(--dv-climb)" }}
        strokeWidth="2.600"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
      />
      <circle cx="73" cy="21" r="2.600" style={{ fill: "var(--dv-climb)" }} />
      {[47, 55].map((y) => (
        <g key={y}>
          <circle cx="47" cy={y + 1} r="3" fill="#6fb08d" />
          <path
            d={`M45.500 ${y + 1}l1.100 1.200 2-2.400`}
            fill="none"
            stroke="#fdf8ec"
            strokeWidth="1.100"
            strokeLinecap="round"
          />
          <path
            d={`M54 ${y + 1}h19`}
            style={{ stroke: "var(--dv-line)" }}
            strokeWidth="2.400"
            strokeLinecap="round"
          />
        </g>
      ))}
      <path d="M43 62h34v17H43z" fill="#fdf8ec" />
      <circle cx="49" cy="70.500" r="3.800" fill="#d99b6c" />
      <path d="M45.200 69.500c0-6 7.600-6 7.600 0-2-2-5.600-2-7.600 0z" fill="#2c1a14" />
      <path d="M57 67.500h15M57 73h10" stroke="#8b8494" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
