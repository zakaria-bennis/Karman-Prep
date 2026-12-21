// The two drawings on "who is this for" (the plan questions' welcome and the reserve form), drawn in code.
// Redrawn 2026-12-21 at the founder's word: the first pair read as childish (a graduate in cap and gown,
// a mother holding a small boy). These are flat, faceless and grown-up: a high-school student with
// a hoodie and a laptop, and a parent standing beside a teenager, an arm round their shoulder.
// Each stirs a little when its card is pointed at or picked (reserve.css, intake.css).

const SKIN = "#f1cfae";
const SKIN_DEEP = "#c98f66";
const HAIR = "#2f2420";
const HAIR_WARM = "#5a3c2b";
const NAVY = "#3d4f96";
const NAVY_DEEP = "#27356f";
const IVORY = "#f4ead2";
const IVORY_SHADE = "#d9cba8";
const CLAY = "#b5654a";
const GROUND = "rgb(0 0 0 / 0.28)";

/** A high-school student: in a hoodie, a laptop held in front. */
export function StudentPicture() {
  return (
    <svg className="rs-pic" viewBox="0 0 240 220" aria-hidden="true" focusable="false">
      <ellipse cx="120" cy="208" rx="66" ry="6" fill={GROUND} />
      {/* hoodie */}
      <path d="M62 208 C62 152 88 126 120 126 C152 126 178 152 178 208 Z" fill={NAVY} />
      <path d="M100 130 C104 146 136 146 140 130 C134 126 106 126 100 130 Z" fill={NAVY_DEEP} />
      {/* neck and head */}
      <rect x="111" y="106" width="18" height="24" rx="8" fill={SKIN_DEEP} />
      <circle cx="120" cy="86" r="28" fill={SKIN} />
      <path
        d="M90 94 A30 32 0 0 1 150 94 C146 84 130 78 114 80 C104 81 96 86 90 94 Z"
        fill={HAIR}
      />
      {/* hood strings */}
      <g className="rs-pic-wave">
        <path
          d="M110 140 L108 156 M130 140 L132 156"
          fill="none"
          stroke={IVORY}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      {/* laptop, held in both hands */}
      <rect x="78" y="156" width="84" height="50" rx="7" fill={IVORY} />
      <rect
        x="78"
        y="156"
        width="84"
        height="50"
        rx="7"
        fill="none"
        stroke={IVORY_SHADE}
        strokeWidth="2"
      />
      <circle cx="120" cy="181" r="6" fill={CLAY} />
      <circle cx="78" cy="184" r="9" fill={SKIN} />
      <circle cx="162" cy="184" r="9" fill={SKIN} />
    </svg>
  );
}

/** A parent beside their teenager, nearly as tall, an arm round their shoulder. */
export function ParentPicture() {
  return (
    <svg className="rs-pic" viewBox="0 0 240 220" aria-hidden="true" focusable="false">
      <ellipse cx="122" cy="208" rx="82" ry="6" fill={GROUND} />
      {/* the teenager, a little in front */}
      <g className="rs-pic-child">
        <path d="M122 208 C122 158 136 128 158 128 C180 128 194 158 194 208 Z" fill={NAVY} />
        <rect x="150" y="110" width="16" height="22" rx="7" fill={SKIN_DEEP} />
        <circle cx="158" cy="92" r="23" fill={SKIN} />
        <path
          d="M133 100 A25 27 0 0 1 183 100 C179 90 168 84 152 86 C142 87 139 92 133 100 Z"
          fill={HAIR_WARM}
        />
        {/* backpack strap */}
        <path
          d="M172 132 C178 150 180 176 178 208"
          fill="none"
          stroke={NAVY_DEEP}
          strokeWidth="7"
          strokeLinecap="round"
        />
      </g>
      {/* the parent */}
      <g className="rs-pic-nuzzle">
        <path d="M44 208 C44 142 62 106 88 106 C114 106 132 142 132 208 Z" fill={IVORY} />
        <path d="M72 110 C76 150 100 150 104 110 C96 104 80 104 72 110 Z" fill={CLAY} />
        <rect x="79" y="86" width="18" height="26" rx="8" fill={SKIN_DEEP} />
        <circle cx="88" cy="66" r="25" fill={SKIN} />
        <path d="M61 74 A27 29 0 0 1 115 74 C111 64 98 58 82 60 C72 61 67 66 61 74 Z" fill={HAIR} />
        {/* the arm round the teenager's shoulder */}
        <path
          d="M118 132 C140 126 160 132 178 146"
          fill="none"
          stroke={IVORY}
          strokeWidth="16"
          strokeLinecap="round"
        />
        <circle cx="180" cy="148" r="9" fill={SKIN} />
      </g>
    </svg>
  );
}
