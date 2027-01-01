// The pictures of "How to claim it": one for every step of every plan, all in one room. A desk, somebody at it, and
// a panel with what is counted. The people are in people.tsx. Drawn in code on a 320 by 240 stage in two sheets:
// the figure behind, which never moves, and in front of it what does (guarantee-walk.css). A scene plays once when
// its step has its turn (data-on) and rests as its last picture; with less motion it is drawn finished.
import { useId, type CSSProperties, type ReactNode } from "react";
import { LINE } from "@/components/site/people";
import {
  Face,
  Forearm,
  LiftedArm,
  OtherForearm,
  RaisedArm,
  Seated,
  thin,
  Thumb,
  type Mate,
  type Pose,
  type Who,
} from "./people";

const at = (s: number) => ({ "--at": `${s}s` }) as CSSProperties;

/** The desk along the foot of the picture. */
const Desk = () => (
  <>
    <path d="M-2 192h324v50H-2z" className="gw-desk" />
    <path d="M-2 192h324" {...thin} />
    <path d="M14 226q50-3 96 0M210 232q44-3 84 0" {...thin} opacity="0.250" />
  </>
);

/** The panel beside the figure, and its title. */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <rect x="172" y="28" width="136" height="148" rx="12" className="gw-panel" />
      <text x="184" y="48" fontSize="13">
        {title}
      </text>
      {children}
    </>
  );
}

const Tick = ({ x, y, r = 7, s }: { x: number; y: number; r?: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${r / 7})`}>
    <g className="gw-pop" style={at(s)}>
      <circle r="7" className="gw-mark" />
      <path
        d="M-3.200.300l2.300 2.400 4.200-4.900"
        fill="none"
        className="gw-on"
        strokeWidth="1.900"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  </g>
);

/** A score report: College Board's one page, with the total on it. */
function Report({ score, label, up }: { score: number; label?: string; up?: string }) {
  return (
    <>
      <rect width="84" height="104" rx="4" className="gw-sheet" />
      <path d="M0 4a4 4 0 0 1 4-4h76a4 4 0 0 1 4 4v10H0z" className="gw-mark" />
      <text x="42" y={label ? 32 : 40} textAnchor="middle" fontSize="11.500">
        {label}
      </text>
      <text x="42" y={label ? 62 : 52} textAnchor="middle" fontSize="29">
        {score}
      </text>
      {up ? (
        <g className="gw-pop" style={at(1.2)}>
          <rect x="17" y="74" width="50" height="19" rx="9.500" className="gw-mark" />
          <text x="42" y="88" textAnchor="middle" fontSize="12.500" className="gw-on-text">
            {up}
          </text>
        </g>
      ) : (
        <path d="M14 68h56M14 77h56M14 86h38" className="gw-rule" />
      )}
    </>
  );
}

export type SceneName =
  | "send"
  | "class"
  | "session"
  | "weekly"
  | "days"
  | "ten"
  | "exams"
  | "sat"
  | "new"
  | "result";

export interface SceneWords {
  /** The made-up student's first score, and the one they finish with. */
  start: number;
  end: number;
  /** What each picture's panel is called. */
  names: {
    start: string;
    day: string;
    days: string;
    classes: string;
    sessions: string;
    tests: string;
    practice: string;
    daily: string;
    exams: string;
    sat: string;
    score: string;
  };
  classes: { value: string; share: number };
  practice: { value: string; share: number };
  /** Full-length tests of the Cohort's nine weeks. */
  tests: number;
  /** Pro: the days it runs, how many of them hold a Daily 10, and the exams. */
  days: number;
  dailyShare: { value: string; share: number };
  exams: number;
}

/** The first report goes from the hand into the portal. Pro: the student sends it, and it is day 1. */
function Send({ w, who }: { w: SceneWords; who: Who }) {
  return (
    <>
      <Panel title={who === "son" ? w.names.day : w.names.start}>
        <rect x="198" y="58" width="84" height="104" rx="5" className="gw-slot" />
      </Panel>
      <LiftedArm who={who} />
      <g transform="translate(198 58)">
        <g className="gw-hand-in">
          <Report score={w.start} />
        </g>
      </g>
      <g className="gw-let-go">
        <Thumb />
      </g>
      <Tick x={282} y={162} r={10} s={1} />
    </>
  );
}

const CLASS: Mate[] = ["curls", "long", "scarf", "short", "tail"];

/** The live class: the tutor over five classmates, and he raises his hand. */
function LiveClass({ w }: { w: SceneWords }) {
  return (
    <>
      <Panel title={w.names.classes}>
        <Tile x={184} y={56} width={54} height={46} who="tutor" size={1.15} />
        {CLASS.map((m, i) => (
          <Tile
            key={m}
            x={i === 0 ? 242 : 184 + (i - 1) * 28.5}
            y={i === 0 ? 56 : 106}
            width={i === 0 ? 54 : 26.5}
            height={i === 0 ? 46 : 30}
            who={m}
            size={i === 0 ? 1.15 : 0.7}
          />
        ))}
        <Count y={157} {...w.classes} />
      </Panel>
      <g className="gw-raise">
        <RaisedArm who="son" />
      </g>
    </>
  );
}

/** Someone on the screen, in a window of their own. */
function Tile({
  x,
  y,
  width,
  height,
  who,
  size,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  who: Mate;
  size: number;
}) {
  const id = useId().replace(/[^\w-]/g, "");
  return (
    <>
      <clipPath id={id}>
        <rect x={x} y={y} width={width} height={height} rx="5" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={x} y={y} width={width} height={height} className="gw-tile" />
        <g transform={`translate(${x + width / 2} ${y + height * 0.47}) scale(${size})`}>
          <Face who={who} />
        </g>
      </g>
    </>
  );
}

/** A bar that fills to its share, with its number on the same line. */
const Count = ({
  y,
  value,
  share,
  s = 0.3,
}: {
  y: number;
  value: string;
  share: number;
  s?: number;
}) => (
  <>
    <path d={`M187 ${y}h58`} className="gw-track" />
    <path
      d={`M187 ${y}h${(58 * share).toFixed(1)}`}
      pathLength={1}
      className="gw-fill"
      style={at(s)}
    />
    <text
      x="296"
      y={y + 4.5}
      fontSize="12"
      textAnchor="end"
      className="gw-pop gw-strong"
      style={at(s + 0.7)}
    >
      {value}
    </text>
  </>
);

/** One-on-one: the tutor alone on the screen, and every session ticked. */
function Session({ w }: { w: SceneWords }) {
  return (
    <>
      <Panel title={w.names.sessions}>
        <Tile x={184} y={56} width={112} height={82} who="tutor" size={2.1} />
        {Array.from({ length: 5 }, (_, i) => (
          <g key={i}>
            <circle cx={194 + i * 23} cy="156" r="8" className="gw-slot" />
            <Tick x={194 + i * 23} y={156} r={8} s={0.3 + i * 0.25} />
          </g>
        ))}
      </Panel>
      <g className="gw-raise">
        <RaisedArm who="son" />
      </g>
    </>
  );
}

/** The week's work: the full-length tests and the practice. */
function Weekly({ w, counted }: { w: SceneWords; counted: boolean }) {
  const n = counted ? w.tests : 5;
  return (
    <>
      <Panel title={w.names.tests}>
        {Array.from({ length: n }, (_, i) => {
          const across = counted ? 5 : n;
          const x = 184 + (i % across) * 23;
          const y = 56 + Math.floor(i / across) * 29;
          return (
            <g key={i}>
              <rect x={x} y={y} width="19" height="25" rx="2.500" className="gw-sheet" />
              <path
                d={`M${x + 4} ${y + 6}h11M${x + 4} ${y + 10}h8`}
                className="gw-rule"
                strokeWidth="1.400"
              />
              <Tick x={x + 13} y={y + 18} r={5} s={0.2 + i * 0.12} />
            </g>
          );
        })}
        <g transform={counted ? undefined : "translate(0 -20)"}>
          <text x="184" y="139" fontSize="13">
            {w.names.practice}
          </text>
          <Count y={157} s={1.3} {...w.practice} />
        </g>
      </Panel>
      <Writing />
    </>
  );
}

/** He writes in his notebook. */
const Writing = () => (
  <>
    <path d="M70 204h64l9 27H60z" className="gw-sheet" />
    <path d="M72 212h32M70 219h40M68 226h30" className="gw-rule" strokeWidth="1.500" />
    <OtherForearm who="son" />
    <g className="gw-write">
      <Forearm who="son" pencil />
    </g>
  </>
);

/** A calendar of every day of the guarantee, filling in without a gap. */
function Days({ w }: { w: SceneWords }) {
  return (
    <>
      <Panel title={w.names.days}>
        {Array.from({ length: w.days }, (_, i) => {
          const place = { x: 184 + (i % 10) * 11.4, y: 58 + Math.floor(i / 10) * 11.8 };
          return (
            <g key={i}>
              <rect {...place} width="9.400" height="9.400" rx="2.500" className="gw-empty" />
              <rect
                {...place}
                width="9.400"
                height="9.400"
                rx="2.500"
                className="gw-pop gw-mark"
                style={at(0.1 + i * 0.02)}
              />
            </g>
          );
        })}
      </Panel>
      <Laptop />
    </>
  );
}

/** His laptop, seen from behind: his hands are on its keys. */
const Laptop = () => (
  <>
    <path d="M56 153a5 5 0 0 1 5-5h62a5 5 0 0 1 5 5l3 48H53z" className="gw-lid" />
    <circle cx="92" cy="174" r="4.500" className="gw-lid-mark" />
    <path d="M44 201h96l-3 6H47z" className="gw-lid" />
  </>
);

/** Ten answers, ticked one by one, and the days it was done. */
function Ten({ w }: { w: SceneWords }) {
  return (
    <>
      <Panel title={w.names.daily}>
        {Array.from({ length: 10 }, (_, i) => {
          const [x, y] = [195 + (i % 5) * 22.5, 70 + Math.floor(i / 5) * 25];
          return (
            <g key={i}>
              <circle cx={x} cy={y} r="8.500" className="gw-slot" />
              <Tick x={x} y={y} r={8.5} s={0.15 + i * 0.14} />
            </g>
          );
        })}
        <path d="M187 134h106" className="gw-track" />
        <path
          d={`M187 134h${(106 * w.dailyShare.share).toFixed(1)}`}
          pathLength={1}
          className="gw-fill"
          style={at(1.6)}
        />
        <text
          x="240"
          y="160"
          fontSize="13"
          textAnchor="middle"
          className="gw-pop gw-strong"
          style={at(2.2)}
        >
          {w.dailyShare.value}
        </text>
      </Panel>
      <Writing />
    </>
  );
}

/** The full-length exams, finished one after another. */
function Exams({ w }: { w: SceneWords }) {
  return (
    <>
      <Panel title={w.names.exams}>
        {Array.from({ length: w.exams }, (_, i) => {
          const [x, y] = [184 + (i % 5) * 23, 62 + Math.floor(i / 5) * 52];
          return (
            <g key={i}>
              <rect x={x} y={y} width="20" height="42" rx="3" className="gw-sheet" />
              <text x={x + 10} y={y + 17} fontSize="12" textAnchor="middle">
                {i + 1}
              </text>
              <Tick x={x + 10} y={y + 30} r={6} s={0.2 + i * 0.2} />
            </g>
          );
        })}
      </Panel>
      <Laptop />
    </>
  );
}

/** Test day: a question, its four answers, and one picked. `then`: the new score follows on the same screen. */
function Sat({ w, then }: { w: SceneWords; then: boolean }) {
  return (
    <>
      <Panel title={w.names.sat}>
        <g className={then ? "gw-first" : undefined}>
          <path d="M186 63h106M186 72h88M186 81h98" className="gw-rule" strokeWidth="3" />
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(184 ${92 + i * 19})`}>
              <rect width="112" height="15" rx="5" className="gw-slot" />
              <circle cx="9" cy="7.500" r="3.200" className="gw-slot" />
              <path
                d={`M18 7.500h${[62, 78, 54, 70][i]}`}
                className="gw-rule"
                strokeWidth="2.600"
              />
            </g>
          ))}
          <g className="gw-fade" style={at(0.15)}>
            <rect x="184" y="130" width="112" height="15" rx="5" className="gw-picked" />
            <circle cx="193" cy="137.500" r="3.400" className="gw-mark" />
            <path d="M202 137.500h54" className="gw-picked-line" />
          </g>
        </g>
        {then && (
          <g className="gw-second">
            <rect x="174" y="54" width="132" height="116" className="gw-cover" />
            <g transform="translate(198 60)">
              <Report score={w.end} label={w.names.score} up={`+${w.end - w.start}`} />
            </g>
          </g>
        )}
      </Panel>
      <Laptop />
    </>
  );
}

/** The new report, held up, with his mother beside him. */
function New({ w }: { w: SceneWords }) {
  return (
    <g transform="translate(34 0)">
      <LiftedArm who="son" />
      <g className="gw-lift">
        <g transform="translate(160 44) rotate(4) scale(1.160)">
          <Report score={w.end} label={w.names.score} up={`+${w.end - w.start}`} />
        </g>
      </g>
      <Thumb />
    </g>
  );
}

/** Who sits at the desk in each picture, and what the hands do. */
const AT_DESK: Record<SceneName, readonly { who: Who; pose: Pose; x?: number }[]> = {
  send: [{ who: "mother", pose: "hold" }],
  class: [{ who: "son", pose: "raise" }],
  session: [{ who: "son", pose: "raise" }],
  weekly: [{ who: "son", pose: "write" }],
  days: [{ who: "son", pose: "type" }],
  ten: [{ who: "son", pose: "write" }],
  exams: [{ who: "son", pose: "type" }],
  sat: [{ who: "son", pose: "type" }],
  new: [
    { who: "mother", pose: "watch", x: 56 },
    { who: "son", pose: "hold", x: 126 },
  ],
  result: [{ who: "son", pose: "type" }],
};

/** One step's picture. `pro`: the student sends their own report; `counted`: the tests have a set number. */
export function Scene({
  name,
  words: w,
  pro,
  counted,
}: {
  name: SceneName;
  words: SceneWords;
  pro: boolean;
  counted: boolean;
}) {
  const id = useId().replace(/[^\w-]/g, "");
  const who: Who = pro ? "son" : "mother";
  const seated = name === "send" ? [{ who, pose: "hold" as const }] : AT_DESK[name];
  const drawn: Record<SceneName, () => ReactNode> = {
    send: () => <Send w={w} who={who} />,
    class: () => <LiveClass w={w} />,
    session: () => <Session w={w} />,
    weekly: () => <Weekly w={w} counted={counted} />,
    days: () => <Days w={w} />,
    ten: () => <Ten w={w} />,
    exams: () => <Exams w={w} />,
    sat: () => <Sat w={w} then={false} />,
    new: () => <New w={w} />,
    result: () => <Sat w={w} then />,
  };
  const sheet = { viewBox: "0 0 320 240", preserveAspectRatio: "xMidYMax slice" };
  return (
    <>
      <svg className="gw-people" {...sheet} aria-hidden="true">
        <defs>
          <radialGradient id={`${id}f`} cx="0.42" cy="0.38" r="0.75">
            <stop offset="0" stopColor="#fde9d4" />
            <stop offset="0.7" stopColor="#f8dcc0" />
            <stop offset="1" stopColor="#eebb98" />
          </radialGradient>
        </defs>
        {seated.map((p) => (
          <Seated key={p.who} {...p} face={`url(#${id}f)`} />
        ))}
        <Desk />
      </svg>
      <svg className="gw-prop" {...sheet} stroke="none" fill={LINE} aria-hidden="true">
        {drawn[name]()}
      </svg>
    </>
  );
}
