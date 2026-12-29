// The people in "How to claim it": the mother and her son of the site's own drawings (site/people.tsx), seated at a
// desk, and the tutor and classmates they see on the screen. Drawn on the scenes' 320 by 240 stage. A figure is
// still; the arm that moves is drawn apart (scenes.tsx), so only that is repainted.
import {
  BLUSH,
  fine,
  HAIR,
  HAIR_LIGHT,
  ink,
  LINE,
  MotherHead,
  SKIN,
  SKIN_SHADE,
  SonHead,
} from "@/components/site/people";

export const line = { ...ink, strokeWidth: 1.9 };
export const thin = { ...fine, strokeWidth: 1.3 };

/** What each of them wears: the main color, and the color of its seams. */
const WEARS = {
  son: { cloth: "#7fa06c", seam: "#4f7341" },
  mother: { cloth: "#3f5fa8", seam: "#2c4380" },
} as const;
export type Who = keyof typeof WEARS;

/** The arm on the picture's left, from the shoulder to the elbow at the desk. Mirrored for the other one. */
const UpperArm = ({ who }: { who: Who }) => (
  <>
    <path
      d="M58 148c-10 3-14.500 11-16.500 21-1.500 7-4.500 12-5 18.500-.500 8 5 13 13 12.500 6-.400 11-1.500 16-3l2-26"
      fill={WEARS[who].cloth}
      {...line}
    />
    <path
      d="M44.500 181c2.800-.300 5-1.300 6.800-3M42.500 187c2.800.800 5.200.700 7.400-.200"
      {...thin}
      stroke={WEARS[who].seam}
    />
  </>
);
const FLIP = "translate(184 0) scale(-1 1)";

/** Head, neck and jacket, to where the desk hides the rest. The middle of the figure is at 92. */
function Bust({ who, face }: { who: Who; face: string }) {
  const { cloth, seam } = WEARS[who];
  return (
    <>
      {who === "mother" && (
        <g transform="translate(-103.200 16.600) scale(1.420)">
          <circle cx="158" cy="24" r="9.500" fill={HAIR} {...ink} />
          <path d="M153 19c3-3 8-3 11 0M156 26c3 2 7 1.500 10-1" {...fine} stroke={HAIR_LIGHT} />
        </g>
      )}
      <path d="M54 152c9-16 67-16 76 0l6 60H48Z" fill={cloth} {...line} />
      <path d="M78 137l14 25 14-25c-8-4-20-4-28 0Z" fill="#fffaf3" {...line} />
      <path d="M92 162v48" {...thin} stroke={seam} strokeWidth="2" />
      <path
        d="M66 150c-2 18-3 36-3 54M118 150c2 18 3 36 3 54"
        {...thin}
        stroke={seam}
        opacity="0.6"
      />
      <path d="M82 118h20v16c-6 6-14 6-20 0Z" fill={SKIN_SHADE} {...line} />
      {who === "mother" ? (
        <g transform="translate(-103.200 16.600) scale(1.420)">
          <MotherHead face={face} />
        </g>
      ) : (
        <g transform="translate(-63 -72.400) scale(1.550)">
          <SonHead face={face} />
        </g>
      )}
    </>
  );
}

export type Pose = "type" | "write" | "hold" | "raise" | "watch";

/** One of them at the desk, at `x`. Which arms are drawn here depends on what the hands do. */
export function Seated({
  who,
  pose,
  x = 92,
  face,
}: {
  who: Who;
  pose: Pose;
  x?: number;
  face: string;
}) {
  return (
    <g transform={`translate(${x - 92} 0)`}>
      <Bust who={who} face={face} />
      <UpperArm who={who} />
      {pose !== "hold" && pose !== "raise" && (
        <g transform={FLIP}>
          <UpperArm who={who} />
        </g>
      )}
    </g>
  );
}

/** A forearm lying on the desk from the elbow, with its cuff and its hand; `pencil`: the hand holds one. */
export function Forearm({ who, pencil }: { who: Who; pencil?: boolean }) {
  const { cloth, seam } = WEARS[who];
  return (
    <>
      {pencil && (
        <g strokeLinejoin="round">
          <path
            d="M81.500 175.500l4.600-2.400 15.400 27.900-4.500 2.600Z"
            fill="#5f7fc4"
            {...line}
            strokeWidth="1.500"
          />
          <path
            d="M97 203.600l4.500-2.600 1.500 8.200Z"
            fill="#f3d7a8"
            {...line}
            strokeWidth="1.400"
          />
          <path d="M102 206l1 3.200-2.600-2Z" fill={LINE} />
        </g>
      )}
      <path
        d={
          pencil
            ? "M75 193.500c5-3.500 11-4.300 15.500-3 3.500 1 5.800 3 6.500 5.600.600 2-.300 3.400-1.800 3.800 1.300 1.500 1 3.600-.700 4.500-.200 2-1.800 3.200-4 3.300-6 .300-12-.700-17.500-1.700Z"
            : "M75 193.500c6-2.500 12-3 17-2 3.500.700 8 2 11 3.300 2 1 1.700 3.300-.600 3.200 1.800 1 1.400 3.200-.700 3.100 1.200 1.200.500 2.900-1.400 2.700.600 1.300-.400 2.500-2.200 2.400-8.500.200-17-.200-25.100-.500Z"
        }
        fill={SKIN}
        {...line}
        strokeWidth="1.600"
      />
      <path
        d={
          pencil
            ? "M95.200 199.900c-2.700-.500-5 .100-6.700 1.500M94.500 204.400c-2.200-.500-4.200-.200-5.700.700"
            : "M102.400 198l-7.500-1.400M101.700 201.100l-7.300-1M100.300 203.800l-6.300-.500"
        }
        {...thin}
        strokeWidth="1"
      />
      <path
        d="M37 188c-1.500 8.500 3.500 15.500 12 17 9 1.500 18 2.300 28 2.500l2-16.500c-8-.300-15-1.200-21-2.500"
        fill={cloth}
        {...line}
      />
      <path d="M72.500 190.800l-1.800 16.400" {...thin} stroke={seam} />
    </>
  );
}
/** The same forearm on the picture's right. */
export const OtherForearm = ({ who }: { who: Who }) => (
  <g transform={FLIP}>
    <Forearm who={who} />
  </g>
);

/** The arm on the picture's right, bent up from the elbow on the desk, its fingers behind what it holds. */
export function LiftedArm({ who }: { who: Who }) {
  const { cloth, seam } = WEARS[who];
  return (
    <>
      <path
        d="M156 168c-1.500-6 .500-12.500 5-16 4-3 9.500-2.500 11 1.200 1.300 3.200.300 8-2 12.300-1.200 2.700-2.800 5.300-4.500 7.500Z"
        fill={SKIN}
        {...line}
        strokeWidth="1.600"
      />
      <path
        d="M126 148c10 3 13.500 10.500 15.500 19l2.500 9.500 9-13.500 14 9.500c-4.500 9-9.500 17-15 23.500-5 6-14 5.500-17.500-1.500-4-8-6.500-15.500-8.500-24"
        fill={cloth}
        {...line}
      />
      <path
        d="M150.500 167l13.700 9.300M137 187c1.800-2 4-3.200 6.700-3.500"
        {...thin}
        stroke={seam}
      />
    </>
  );
}
/** Its thumb, in front of what it holds. */
export const Thumb = () => (
  <path
    d="M158.500 165.500c.500-4.500 3-8.500 6.800-10.300 2-.900 3.900.500 3.200 2.600-1 3-2.800 5.500-4.500 8.700"
    fill={SKIN}
    {...line}
    strokeWidth="1.500"
  />
);

/** The same arm raised to ask something: the hand open, the thumb on the side of the head. */
export function RaisedArm({ who }: { who: Who }) {
  const { cloth, seam } = WEARS[who];
  return (
    <>
      <path
        d="M144 121c-1.500-5-3-9-3.200-12.500-.100-2.500 2.800-3 3.900-.800l2 4.300c-.300-5-.800-10.500-.600-15 .200-2.600 3.500-2.600 3.900-.100l1.200 9.600.300-12c.200-2.700 3.700-2.700 4 0l.500 12 1.900-9.700c.600-2.500 3.700-2 3.700.500l-1.100 12.300 2.500-5.300c1.200-2.100 3.900-1 3.400 1.300-1.300 6-3.400 11-5.400 16.400Z"
        fill={SKIN}
        {...line}
        strokeWidth="1.500"
      />
      <path
        d="M126 148c7 1.500 11 5 13.500 10l2-38.500 21 2c0 17-1.500 34-5.500 50-2 8.500-10.500 11.500-17.500 6.500-6-4.300-10.500-9.500-13.500-15"
        fill={cloth}
        {...line}
      />
      <path
        d="M141.300 126.500l20.900 1.800M143.500 160c1.700 1.700 2.500 3.700 2.600 6"
        {...thin}
        stroke={seam}
      />
    </>
  );
}

const MATES = {
  tutor: { skin: "#d9a57c", shade: "#b98059", hair: "#2f2320", cloth: "#5d6f9c" },
  curls: { skin: "#9a6544", shade: "#7c4d32", hair: "#241a17", cloth: "#c08a5a" },
  long: { skin: "#f3d2b3", shade: "#dfae8a", hair: "#7a4b2d", cloth: "#7f94c2" },
  scarf: { skin: "#e7bd97", shade: "#cc9870", hair: "#8d9f7c", cloth: "#6f8563" },
  short: { skin: "#f6dac0", shade: "#e3b594", hair: "#3b2a22", cloth: "#9a7f9f" },
  tail: { skin: "#c78f66", shade: "#a77049", hair: "#2a1f1b", cloth: "#5f8f93" },
} as const;
export type Mate = keyof typeof MATES;

const BACK: Partial<Record<Mate, string>> = {
  long: "M-11.500-4c-1 9-1.500 16 .500 21h22c2-5 1.500-12 .500-21Z",
  tail: "M8-10c8-2 10 6 7 14-3-3-6-6-8-7Z",
  curls: "M-11 0c-4-3-3-8 0-9-1-5 4-8 7-7 3-3 9-2 11 1 4 0 6 4 4 7 3 2 2 7-1 8Z",
};
const FRONT: Record<Mate, string> = {
  tutor:
    "M-11-1c-2-10 4-15 11.500-15S13-11 11-1c-1.500-3-2.500-5-3-7.500C3-6-4-6.500-7.500-8c-1 3-2 5-3.500 7Z",
  curls: "M-10.500-3c0-7 4-10 10.500-10s10.500 3 10.500 10c-2-3-5-5-10.500-5s-8.500 2-10.500 5Z",
  long: "M-11 3c-3-12 3-18.500 11-18.500S14-9 11 3C9-1 7.500-5 7-8-1-3-7-3-9-4c-.500 3-1 5-2 7Z",
  scarf: "",
  short:
    "M-10.800-2c-1.700-9 3.800-13.500 11-13.500S12.500-11 10.800-2C9-4 8-6.500 7.500-8.500c-5 2-11 2-15 .500-.700 2.500-1.800 4.300-3.300 6Z",
  tail: "M-10.800-2c-1.700-9 3.800-13.500 11-13.500S12.500-11 10.800-2C8-8 3-9.500 0-9.500S-8-8-10.800-2Z",
};

/** Someone on the screen: head and shoulders, the middle of the face at 0, 0. */
export function Face({ who, mouth = "M-4 6q4 3 8 0" }: { who: Mate; mouth?: string }) {
  const c = MATES[who];
  const l = { ...ink, strokeWidth: 1.1 };
  return (
    <>
      {BACK[who] && <path d={BACK[who]} fill={c.hair} {...l} />}
      <path d="M-19 30c0-9 8-14 19-14s19 5 19 14Z" fill={c.cloth} {...l} />
      <path d="M-4.500 9h9v7c-2.500 3-6.500 3-9 0Z" fill={c.shade} {...l} />
      {who === "scarf" && (
        <path
          d="M0-16c9 0 14 6 14 15 0 8-2 15-6 20-5 2-11 2-16 0-4-5-6-12-6-20 0-9 5-15 14-15Z"
          fill={c.hair}
          {...l}
        />
      )}
      <path
        d={
          who === "scarf"
            ? "M-8.500-2c0-10 17-10 17 0 0 7-3.500 11.500-8.500 11.500S-8.500 5-8.500-2Z"
            : "M-10.500-2c0-11 21-11 21 0 0 8-4.500 13-10.500 13S-10.500 6-10.500-2Z"
        }
        fill={c.skin}
        {...l}
      />
      <path d={FRONT[who]} fill={c.hair} {...l} />
      <circle cx="-4.200" cy="0" r="1.200" fill="#2a1c16" />
      <circle cx="4.200" cy="0" r="1.200" fill="#2a1c16" />
      <ellipse cx="-6.500" cy="3.800" rx="2" ry="1.100" fill={BLUSH} opacity="0.4" />
      <ellipse cx="6.500" cy="3.800" rx="2" ry="1.100" fill={BLUSH} opacity="0.4" />
      <path d={mouth} {...fine} strokeWidth="1.200" />
      {who === "tutor" && (
        <g fill="none" stroke={LINE} strokeWidth="1">
          <circle cx="-4.200" cy="0" r="3.300" />
          <circle cx="4.200" cy="0" r="3.300" />
          <path d="M-.900-.300q.900-.700 1.800 0" />
        </g>
      )}
    </>
  );
}
