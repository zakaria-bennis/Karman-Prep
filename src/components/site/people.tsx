// The mother and her son that the site draws, shared by "Who is reserving the seat?" (RolePictures.tsx) and the
// guarantee's steps (deal/guarantee/people.tsx): their faces, the colors of skin and hair, and the brown line.
export const LINE = "#4a3528";
export const SKIN = "#f8dcc0";
export const SKIN_SHADE = "#eebb98";
export const BLUSH = "#f0958a";
export const HAIR = "#3b2a22";
export const HAIR_LIGHT = "#6b4a38";

export const ink = {
  stroke: LINE,
  strokeWidth: 1.5,
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
};
export const fine = { ...ink, strokeWidth: 1.1, fill: "none" };

/** Her face and hair, without the bun. `face`: the paint of the skin. It stands around (138, 52). */
export function MotherHead({ face }: { face: string }) {
  return (
    <>
      <path d="M118 50c0-17 40-17 40 0 0 17-9 27-20 27s-20-10-20-27Z" fill={face} {...ink} />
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
      <circle cx="117.700" cy="65" r="1.700" fill="#f1d27a" stroke={LINE} strokeWidth="0.700" />
    </>
  );
}

/** Her son's face and hair, around (100, 104). */
export function SonHead({ face }: { face: string }) {
  return (
    <>
      <path
        d="M82 104c0-17 36-17 36 0 0 15-8 24-18 24s-18-9-18-24Z"
        fill={face}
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
      <path d="M88 86c7-4 16-4 23-1M85 93c5 2 10 2 15 0" {...fine} stroke={HAIR} opacity="0.6" />
    </>
  );
}
