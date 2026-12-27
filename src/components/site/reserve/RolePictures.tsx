// The two drawings on "Who is reserving the seat?" (founder, 2026-11-14), drawn in code in the site's
// hand-painted manner: warm brown line work that wobbles a little like a brush, soft shading, paper grain.
// A mother and her teenage son standing close, her arm round him, his hand on his backpack strap
// (redrawn 2026-12-22: every arm has a shoulder, elbow and cuff, and the thumbs are on the body's side), and a girl in her graduation cap and gown holding up
// her rolled diploma.
// Each moves a little when its card is hovered or picked (reserve.css).
import type { ReactNode } from "react";

const LINE = "#4a3528";
const SKIN = "#f8dcc0";
const SKIN_SHADE = "#eebb98";
const BLUSH = "#f0958a";
const HAIR = "#3b2a22";
const HAIR_LIGHT = "#6b4a38";
const NAVY = "#24316b";
const NAVY_DEEP = "#161f49";
const NAVY_LIGHT = "#3d4f96";
const PAPER = "#fbf3df";
const PAPER_SHADE = "#e9dcbb";
const RIBBON = "#c8372d";

const ink = {
  stroke: LINE,
  strokeWidth: 1.5,
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
};
const fine = { ...ink, strokeWidth: 1.1, fill: "none" };

/** The frame both drawings share: the brush wobble, the paper grain, the shadow on the ground. */
function Painted({ id, children }: { id: string; children: ReactNode }) {
  return (
    <svg className="rs-pic" viewBox="0 0 240 220" aria-hidden="true" focusable="false">
      <defs>
        <filter id={`${id}-brush`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.04"
            numOctaves="2"
            seed="7"
            result="wob"
          />
          <feDisplacementMap in="SourceGraphic" in2="wob" scale="2.2" result="drawn" />
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            seed="3"
            result="grain"
          />
          <feColorMatrix
            in="grain"
            type="matrix"
            values="0 0 0 0 0.2  0 0 0 0 0.14  0 0 0 0 0.1  0 0 0 -1.5 0.62"
            result="specks"
          />
          <feComposite in="specks" in2="drawn" operator="in" result="onShape" />
          <feMerge>
            <feMergeNode in="drawn" />
            <feMergeNode in="onShape" />
          </feMerge>
        </filter>
        <linearGradient id={`${id}-gown`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={NAVY_LIGHT} />
          <stop offset="0.35" stopColor={NAVY} />
          <stop offset="1" stopColor={NAVY_DEEP} />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.42" cy="0.38" r="0.75">
          <stop offset="0" stopColor="#fde9d4" />
          <stop offset="0.7" stopColor={SKIN} />
          <stop offset="1" stopColor={SKIN_SHADE} />
        </radialGradient>
      </defs>
      <ellipse cx="120" cy="210" rx="70" ry="6" fill="rgba(40,30,50,.16)" />
      <g filter={`url(#${id}-brush)`}>{children}</g>
    </svg>
  );
}

/** A few blades of grass and a small flower, at the feet. */
function Grass({ x, flip = false }: { x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 210) scale(${flip ? -1 : 1} 1)`}>
      <path
        d="M0 0q-2-9 1-14M4 0q1-8 5-12M8 0q3-6 8-8M-4 0q-3-6-7-8"
        fill="none"
        stroke="#6f9a5a"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="12" cy="-10" r="2.4" fill="#fffaf3" stroke={LINE} strokeWidth="0.8" />
      <circle cx="12" cy="-10" r="0.9" fill="#f1d27a" />
    </g>
  );
}

export function StudentPicture() {
  return (
    <Painted id="rs-grad">
      <Grass x={54} />
      <Grass x={182} flip />
      {/* her hair, long down her back, a lock lifting on the right */}
      <path
        d="M84 62C78 96 76 124 84 144h58c8-20 6-48 0-82-4-24-54-24-58 0Z"
        fill={HAIR}
        {...ink}
      />
      <g className="rs-pic-lock">
        <path d="M140 88c13 12 18 30 12 50-3-10-8-22-14-32Z" fill={HAIR} {...ink} />
      </g>
      {/* the gown: a wide yoke, pleats falling from it, a zip down the front, a full hem */}
      <path
        d="M76 120c6-13 20-20 36-20s30 7 36 20l14 86c-32 9-68 9-100 0l14-86Z"
        fill="url(#rs-grad-gown)"
        {...ink}
      />
      <path d="M62 206c32 9 68 9 100 0l-2-11c-30 8-66 8-96 0Z" fill={NAVY_DEEP} opacity="0.55" />
      <path
        d="M82 121c10 9 20 12 30 12s20-3 30-12"
        {...fine}
        stroke={NAVY_LIGHT}
        strokeWidth="1.6"
      />
      <path
        d="M92 131c-4 26-8 52-10 76M102 134c-2 26-4 50-4 76M122 134c2 26 4 50 4 76M132 131c4 26 8 52 10 76"
        {...fine}
        stroke={NAVY_DEEP}
        opacity="0.7"
      />
      <path d="M112 133v77" {...fine} stroke={NAVY_LIGHT} strokeWidth="1.4" />
      {/* the stole over her shoulders, and the white collar */}
      <path d="M92 105l9-3 6 70-11 1Z" fill={PAPER} {...ink} />
      <path d="M132 105l-9-3-6 70 11 1Z" fill={PAPER} {...ink} />
      <path
        d="M96.500 160l10 0M96.800 165l10.400-.400M117.500 160l10 0M117.200 164.600l10.400.400"
        {...fine}
        stroke={NAVY}
        strokeWidth="1.6"
      />
      <path d="M99 101c8-3 18-3 26 0l-13 22Z" fill="#fffaf3" {...ink} />
      {/* her left arm at her side, in its bell sleeve */}
      <path
        d="M79 117c-14 10-22 34-24 58 7 8 20 8 27 1 2-22 6-42 11-56Z"
        fill="url(#rs-grad-gown)"
        {...ink}
      />
      <path d="M57 170c7 7 19 7 25 1" {...fine} stroke={NAVY_LIGHT} />
      <path d="M61 178c4 3 12 3 16 0-1 6-4 10-8 10s-7-4-8-10Z" fill={SKIN} {...ink} />
      {/* neck and face */}
      <path d="M104 90h16v12c-5 4-11 4-16 0Z" fill={SKIN_SHADE} {...ink} />
      <path
        d="M90 68c0-19 44-19 44 0 0 18-10 30-22 30S90 86 90 68Z"
        fill="url(#rs-grad-face)"
        {...ink}
      />
      <ellipse cx="98" cy="81" rx="5.500" ry="3.200" fill={BLUSH} opacity="0.3" />
      <ellipse cx="126" cy="81" rx="5.500" ry="3.200" fill={BLUSH} opacity="0.3" />
      <ellipse cx="102" cy="73.500" rx="2.500" ry="3.300" fill="#2a1c16" />
      <ellipse cx="122" cy="73.500" rx="2.500" ry="3.300" fill="#2a1c16" />
      <circle cx="102.900" cy="72.200" r="0.900" fill="#fff" />
      <circle cx="122.900" cy="72.200" r="0.900" fill="#fff" />
      <path d="M97 68.500q5-4.500 10-.500M117 68q5-4 10 .500" {...fine} strokeWidth="1.400" />
      <path
        d="M96.500 62q5.500-3.500 11-1.500M116.500 60.500q5.500-2 11 1.500"
        {...fine}
        stroke={HAIR}
        strokeWidth="1.600"
      />
      <path d="M112.500 77.500q1.800 2.600-1 3.600" {...fine} stroke="#c98f70" />
      <path
        d="M103.500 85.500Q112 96 120.500 85.500 112 88.500 103.500 85.500Z"
        fill="#b8433a"
        {...ink}
        strokeWidth="1.100"
      />
      <path d="M106 86.700q6 2.300 12 0l-1.200 1.800q-4.800 2-9.600 0Z" fill="#fff" />
      {/* her fringe and the locks by her cheeks */}
      <path
        d="M88 71c-3-19 9-30 24-30s27 11 24 30c-5-5-9-11-11-18-6 7-18 11-29 7-2 4-5 8-8 11Z"
        fill={HAIR}
        {...ink}
      />
      <path
        d="M88 68c-4 16-2 32 3 46 2-13 2-29 1-42ZM136 68c4 16 2 32-3 46-2-13-2-29-1-42Z"
        fill={HAIR}
        {...ink}
      />
      <path d="M99 48c8-3 19-3 27 2M96 55c5 2 11 2 16-1" {...fine} stroke={HAIR_LIGHT} />
      {/* the cap: its board seen from below the front edge, a button, and the tassel hanging by her cheek */}
      <path d="M89 51c2-11 44-11 46 0v-8c-8-9-38-9-46 0Z" fill={NAVY_DEEP} {...ink} />
      <path d="M64 34l48 17 48-17v5l-48 17-48-17Z" fill={NAVY_DEEP} {...ink} />
      <path d="M112 17l48 17-48 17-48-17Z" fill={NAVY} {...ink} />
      <path d="M112 21l37 13-37 13" {...fine} stroke={NAVY_LIGHT} opacity="0.8" />
      <ellipse cx="112" cy="34" rx="4" ry="2.200" fill={PAPER} {...ink} strokeWidth="1" />
      <g className="rs-pic-tassel">
        <path d="M112 34c14 1 30 3 40 6v22" {...fine} stroke="#e6c56a" strokeWidth="2" />
        <path d="M149 61h6l3 17c-4 2-8 2-12 0Z" fill="#f1d27a" {...ink} strokeWidth="1.100" />
        <path
          d="M148.500 64.500h7M150.500 68v10M153.500 68v10"
          {...fine}
          stroke="#b8963c"
          strokeWidth="0.900"
        />
      </g>
      {/* her right arm raised: the sleeve falls back from her wrist, and her hand holds the rolled diploma */}
      <g className="rs-pic-wave">
        <path
          d="M138 110c12-8 26-28 34-50l15 6c-2 22-10 48-27 68-9-3-17-11-22-24Z"
          fill="url(#rs-grad-gown)"
          {...ink}
        />
        <path
          d="M150 112c8-10 14-22 19-36M158 124c8-12 14-26 18-42"
          {...fine}
          stroke={NAVY_DEEP}
          opacity="0.7"
        />
        <ellipse
          cx="179.500"
          cy="63"
          rx="8"
          ry="3.600"
          transform="rotate(22 179.500 63)"
          fill={NAVY_DEEP}
          {...ink}
        />
        <path d="M174 60c1-9 4-17 8-24l9 4c-2 8-4 16-7 24Z" fill={SKIN} {...ink} />
        {/* the diploma: a roll of cream paper with its curled ends showing, tied with a red ribbon and bow */}
        <g transform="rotate(-20 190 28)">
          <rect x="156" y="19" width="68" height="17" rx="8.500" fill={PAPER} {...ink} />
          <path d="M160 31.500h58" {...fine} stroke={PAPER_SHADE} strokeWidth="2.400" />
          <ellipse cx="224" cy="27.500" rx="4.200" ry="8.500" fill={PAPER_SHADE} {...ink} />
          <path
            d="M224 22.500c2.200 1.400 2.200 8.600 0 10-1.600-1.200-1.600-5.800 0-6.800"
            {...fine}
            strokeWidth="1"
          />
          <path d="M156.500 23c-3 2-3 7 0 9" {...fine} strokeWidth="1" />
          <path d="M201 18.500h8v18h-8Z" fill={RIBBON} {...ink} strokeWidth="1.100" />
          <path
            d="M205 19c-7-9-15-6-12 0 2 4 8 3 12 0ZM205 19c7-9 15-6 12 0-2 4-8 3-12 0Z"
            fill={RIBBON}
            {...ink}
            strokeWidth="1.100"
          />
          <path d="M203 36l-4 12 5-3 2 5 3-14Z" fill={RIBBON} {...ink} strokeWidth="1.100" />
          <circle cx="205" cy="19.500" r="2.400" fill="#a82a22" {...ink} strokeWidth="1" />
        </g>
        {/* her fingers closed around it */}
        <path d="M178 32c2-5 8-7 13-5s7 7 5 12-9 6-14 4-6-6-4-11Z" fill={SKIN} {...ink} />
        <path
          d="M183 31.500l8 3.400M181.500 35.500l8.500 3.500M181 39.500l7 3"
          {...fine}
          stroke="#c98f70"
        />
      </g>
      {/* two small glints by the diploma */}
      <path
        d="M216 52l1.600 4 4 1.600-4 1.600-1.600 4-1.600-4-4-1.600 4-1.600ZM150 8l1.200 3 3 1.200-3 1.200-1.200 3-1.200-3-3-1.200 3-1.200Z"
        fill="#fffaf3"
        stroke={LINE}
        strokeWidth="0.700"
        className="rs-pic-glint"
      />
    </Painted>
  );
}

/** A hand hanging loose from a cuff at (x, y), seen from the front: the back of the hand outward, the thumb
 *  on the side of the body. Drawn for a right hand (on the left of the picture); `left` mirrors it. */
function LooseHand({ x, y, turn, left }: { x: number; y: number; turn: number; left?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${left ? -1 : 1} 1)`}>
      <path
        d="M-4.400-2c-.900 3-1.100 6-.700 8.600.300 2.400.900 4.600 2 6 .800 1 2 .900 2.500 0 .700.700 1.900.500 2.400-.500.800 0 1.500-.800 1.700-2 .500-3.600.900-8 .600-12.100Z"
        fill={SKIN}
        {...ink}
        strokeWidth="1.200"
      />
      <path
        d="M-.600 12.600c-.300-1.300-.400-2.500-.400-3.700M1.800 12.100c-.100-1-.100-1.900 0-2.800"
        {...fine}
        strokeWidth="0.800"
      />
      <path
        d="M3.700.200c1.700 1.700 2.300 4 1.900 6.500-.300 1.700-2.300 1.700-2.600.100-.200-1.500-.600-2.600-1.300-3.500"
        fill={SKIN}
        {...ink}
        strokeWidth="1.100"
      />
    </g>
  );
}

export function ParentPicture() {
  const CARDIGAN = "#3f5fa8";
  const CARDIGAN_DEEP = "#2c4380";
  const SKIRT = "#efe4cc";
  const JACKET = "#7fa06c";
  const JACKET_DEEP = "#4f7341";
  const DENIM = "#33437f";
  const LEATHER = "#7a5340";
  return (
    <Painted id="rs-mom">
      <clipPath id="rs-son-front">
        <path d="M130 110c6-10 40-10 46 0l3 46c-17 4-35 4-52 0Z" />
      </clipPath>
      <Grass x={40} />
      <Grass x={200} flip />
      <g transform="translate(5 0)">
        {/* the mother, standing tall: a long skirt, a cardigan over a white blouse, hair in a loose bun */}
        <path d="M68 130c-6 28-9 54-8 78h66c2-28-1-54-9-80Z" fill={SKIRT} {...ink} />
        <path
          d="M80 134c-3 26-4 50-4 74M96 134c0 26 1 50 2 74M110 132c3 26 6 50 8 76"
          {...fine}
          stroke="#cbbd9c"
        />
        <path d="M60 208h66l-.500-9c-21 3-44 3-65 0Z" fill="#d9cba8" opacity="0.7" />
        <path d="M78 208c0 4 4 6 10 6h4v-6ZM102 208c0 4 4 6 10 6h4v-6Z" fill={LEATHER} {...ink} />
        {/* her arm at her side: shoulder, a soft bend at the elbow, a cuff at her hip, the hand hanging loose */}
        <LooseHand x={63.5} y={140} turn={2} />
        <path
          d="M75 86c-7.500 2-11.800 8-13.600 16-1.500 6-3.500 10-4 16.500-.500 7-.400 14 .400 21 3.700 1.500 7.700 1.500 11.400 0 0-7 .800-13 2.500-19 1.800-6 3.800-12 4.800-20Z"
          fill={CARDIGAN}
          {...ink}
        />
        <path
          d="M57.600 136c3.700 1.400 7.700 1.400 11.400 0M70.500 117.500c-2.600.700-4.700.300-6.700-1M64.500 101c-1.800 4.500-2.900 8-3.300 11.500"
          {...fine}
          stroke={CARDIGAN_DEEP}
          opacity="0.8"
        />
        {/* the arm round her son: it goes behind his neck, and comes out over his far shoulder below */}
        <path d="M106 82c10 0 19 3 27 8l4 18-26 2Z" fill={CARDIGAN} {...ink} />
        <circle cx="114" cy="25" r="9.500" fill={HAIR} {...ink} />
        <path d="M109 20c3-3 8-3 11 0M112 27c3 2 7 1.500 10-1" {...fine} stroke={HAIR_LIGHT} />
        <path d="M70 86c8-12 38-14 48-2l7 50c-19 5-40 5-59 0Z" fill={CARDIGAN} {...ink} />
        <path d="M84 78l10 20 10-20c-6-3-14-3-20 0Z" fill="#fffaf3" {...ink} />
        <path d="M94 98v36" {...fine} stroke={CARDIGAN_DEEP} strokeWidth="1.600" />
        <circle cx="94" cy="108" r="1.500" fill={PAPER} stroke={LINE} strokeWidth="0.700" />
        <circle cx="94" cy="120" r="1.500" fill={PAPER} stroke={LINE} strokeWidth="0.700" />
        <path
          d="M80 84c-2 16-3 32-3 48M110 84c3 16 5 32 6 48"
          {...fine}
          stroke={CARDIGAN_DEEP}
          opacity="0.7"
        />
        <g className="rs-pic-nuzzle">
          <path d="M86 70h14v11c-4 4-10 4-14 0Z" fill={SKIN_SHADE} {...ink} />
          <g transform="translate(-45 0) rotate(4 138 52)">
            <path
              d="M118 50c0-17 40-17 40 0 0 17-9 27-20 27s-20-10-20-27Z"
              fill="url(#rs-mom-face)"
              {...ink}
            />
            <ellipse cx="125" cy="61" rx="5" ry="3" fill={BLUSH} opacity="0.3" />
            <ellipse cx="151" cy="61" rx="5" ry="3" fill={BLUSH} opacity="0.3" />
            {/* her eyes, open, with a lid over each */}
            <ellipse cx="128" cy="55" rx="2.300" ry="2.900" fill="#2a1c16" />
            <ellipse cx="148" cy="55" rx="2.300" ry="2.900" fill="#2a1c16" />
            <circle cx="128.700" cy="54" r="0.800" fill="#fff" />
            <circle cx="148.700" cy="54" r="0.800" fill="#fff" />
            <path
              d="M123.500 52.500q4.500-3.500 9 0M143.500 52.500q4.500-3.500 9 0"
              {...fine}
              strokeWidth="1.300"
            />
            <path
              d="M122.500 47q5-3 10-1M143.500 46q5-2 10 1"
              {...fine}
              stroke={HAIR}
              strokeWidth="1.500"
            />
            <path d="M138.500 58q1.600 2.400-1 3.200" {...fine} stroke="#c98f70" />
            <path d="M131 66q7 5 14 0" {...fine} strokeWidth="1.500" />
            <path
              d="M116 54c-3-19 9-29 22-29s25 10 22 29c-4-5-7-10-8-16-8 6-20 8-30 4-1 5-3 9-6 12Z"
              fill={HAIR}
              {...ink}
            />
            <path d="M160 50c3 8 3 16 0 24-2-7-3-15-2-22Z" fill={HAIR} {...ink} />
            <path d="M126 31c7-3 16-3 24 1M122 38c5 2 10 2 15-1" {...fine} stroke={HAIR_LIGHT} />
            {/* her ear, clear of the hair, with the earring on its lobe */}
            <path
              d="M119.200 53c-3.400-2.200-5.900 0-5.300 3.600.500 3.200 2.400 5.900 4.500 6.400 1.400.300 2.200-.800 2-2.300"
              fill={SKIN}
              {...ink}
              strokeWidth="1.200"
            />
            <path
              d="M117.900 55.300c-1.600-.700-2.400.500-2 2.300"
              {...fine}
              stroke="#c98f70"
              strokeWidth="0.900"
            />
            <circle
              cx="117.700"
              cy="65"
              r="1.700"
              fill="#f1d27a"
              stroke={LINE}
              strokeWidth="0.700"
            />
          </g>
        </g>
        {/* her son, nearly her height, tucked in against her: a jacket over a tee, jeans, a backpack */}
        <g transform="translate(-13 0)">
          <g className="rs-pic-child">
            {/* her sleeve and cuff, coming out from behind his neck */}
            <path d="M150 92c9-1 18 1 25 6.500l-5 10-20 4Z" fill={CARDIGAN} {...ink} />
            <path d="M171.300 96l-4.300 9.500" {...fine} stroke={CARDIGAN_DEEP} />
            <path d="M134 152h38l4 54h-17l-6-36-6 36h-17Z" fill={DENIM} {...ink} />
            <path
              d="M153 160v12M140 158c-1 14-3 30-5 46M166 158c1 14 3 30 5 46"
              {...fine}
              stroke={NAVY_DEEP}
              opacity="0.7"
            />
            <path
              d="M130 206h17v8h-19c0-3 0-6 2-8ZM159 206h17c2 2 2 5 2 8h-19Z"
              fill={LEATHER}
              {...ink}
            />
            <path d="M130 110c6-10 40-10 46 0l3 46c-17 4-35 4-52 0Z" fill={JACKET} {...ink} />
            <path d="M144 104l9 16 9-16c-5-3-13-3-18 0Z" fill={PAPER} {...ink} />
            <path d="M153 120v37" {...fine} stroke={JACKET_DEEP} strokeWidth="1.600" />
            <path d="M128 148c8 3 16 4 25 4M153 152c9 0 17-1 26-4" {...fine} stroke={JACKET_DEEP} />
            {/* the backpack: a strap over each shoulder, down his chest and round under each arm to the bag */}
            <g clipPath="url(#rs-son-front)">
              {[
                "M141 102c3.500 11 4 22 1 32-2 6-7 10-17 13",
                "M165 102c-3.500 11-4 22-1 32 2 6 7 10 17 13",
              ].map((d) => (
                <g key={d} fill="none">
                  <path d={d} stroke={LINE} strokeWidth="6.600" />
                  <path d={d} stroke={LEATHER} strokeWidth="4.200" />
                </g>
              ))}
            </g>
            <path d="M130 110c6-10 40-10 46 0l3 46c-17 4-35 4-52 0Z" {...ink} fill="none" />
            {/* his far arm, hanging easy: shoulder, elbow, cuff, hand */}
            <LooseHand x={180} y={149} turn={-2} left />
            <path
              d="M171 105c7.500 1 11.500 6.500 13.200 14 1.300 5.800 2.700 9.500 3 15 .200 5 0 10-.900 15-3.900 1.500-8.100 1.500-12 0 .300-5.500-.100-10-1.300-14.500-1.300-5-2.500-9.500-3-14.500"
              fill={JACKET}
              {...ink}
            />
            <path
              d="M174.400 145.300c3.900 1.400 8.100 1.400 12 0M174 131.500c2.500.700 4.700.300 6.700-1"
              {...fine}
              stroke={JACKET_DEEP}
              opacity="0.8"
            />
            {/* his near arm, bent, the hand holding his strap: upper arm down to the elbow, forearm back up */}
            <path
              d="M135 105c-7.500 1.500-10.500 7.500-12 14.500-1.200 5.500-3.200 9-3.700 13.500-.600 5 2.700 8.200 7.500 7.500 5-.800 9.500-3 14-5.500l-3.500-10.300-7 2.300c1.700-4.500 3.200-8.500 4-13"
              fill={JACKET}
              {...ink}
            />
            <path
              d="M134.500 126.200l3.300 9.900M124.500 131.500c1.900-.200 3.500-.900 4.800-2.200M123 135.500c1.900.600 3.600.500 5.200-.200"
              {...fine}
              stroke={JACKET_DEEP}
              opacity="0.8"
            />
            <path
              d="M137.500 124.800c1.500-2.300 4.300-3.400 7.200-3 2.800.300 3 3.200.900 3.500 2.300.300 2.300 3.300 0 3.500 2 .400 1.900 3 -.200 3.200 1.400.500 1.100 2.500-.700 2.700-1.700.200-3.200.300-3.800.300Z"
              fill={SKIN}
              {...ink}
              strokeWidth="1.200"
            />
            <path
              d="M145.600 125.300h-3.200M145.600 128.800h-3M145.400 132h-2.600"
              {...fine}
              strokeWidth="0.800"
            />
            {/* her hand resting on his far shoulder, four fingers over the front of it */}
            <path
              d="M171 101.500c1.500-2.700 5.300-3.500 8.700-2.300 3.800 1.300 5.800 4.300 6.200 8.300.200 1.600.100 2.900-.200 3.900-.500 1.500-2.300 1.400-2.800.200-.100 2-2.900 2.300-3.400.500-.200 2.100-3.100 2.200-3.500.200-.300 1.600-2.900 1.500-3.200-.500-.400-3.500-1.600-6.500-1.800-10.300Z"
              fill={SKIN}
              {...ink}
              strokeWidth="1.200"
            />
            <path
              d="M182.900 111.600c-.100-1.600-.500-3-1.100-4.200M179.500 112.100c-.100-1.700-.500-3.200-1.100-4.400M176 112.300c-.100-1.600-.400-3-.900-4.200"
              {...fine}
              strokeWidth="0.800"
            />
            <path d="M146 96h14v11c-4 4-10 4-14 0Z" fill={SKIN_SHADE} {...ink} />
            <g transform="translate(33 -53) scale(1.2) rotate(-3 100 104)">
              <path
                d="M82 104c0-17 36-17 36 0 0 15-8 24-18 24s-18-9-18-24Z"
                fill="url(#rs-mom-face)"
                {...ink}
                strokeWidth="1.250"
              />
              <ellipse cx="88.500" cy="113" rx="4.200" ry="2.500" fill={BLUSH} opacity="0.28" />
              <ellipse cx="111.500" cy="113" rx="4.200" ry="2.500" fill={BLUSH} opacity="0.28" />
              <ellipse cx="91" cy="107.500" rx="1.900" ry="2.400" fill="#2a1c16" />
              <ellipse cx="109" cy="107.500" rx="1.900" ry="2.400" fill="#2a1c16" />
              <circle cx="91.600" cy="106.700" r="0.650" fill="#fff" />
              <circle cx="109.600" cy="106.700" r="0.650" fill="#fff" />
              <path d="M87 105q4-3 8 0M105 105q4-3 8 0" {...fine} strokeWidth="1.100" />
              <path
                d="M86.500 100.500q4.500-2.500 9-1M104.500 99.500q4.500-1.500 9 1"
                {...fine}
                stroke={HAIR}
                strokeWidth="1.500"
              />
              <path d="M100.500 110q1.400 2-.800 2.800" {...fine} stroke="#c98f70" />
              <path d="M94 117.500q6 4.500 12 0" {...fine} strokeWidth="1.300" />
              <path
                d="M80 106c-4-17 7-27 20-27s24 10 20 27c-3-4-5-9-6-13-7 5-17 7-27 5-2 3-4 6-7 8Z"
                fill={HAIR_LIGHT}
                {...ink}
                strokeWidth="1.250"
              />
              <path
                d="M88 86c7-4 16-4 23-1M85 93c5 2 10 2 15 0"
                {...fine}
                stroke={HAIR}
                opacity="0.6"
              />
            </g>
          </g>
        </g>
      </g>
    </Painted>
  );
}
