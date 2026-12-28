// The painted cards of "How to claim it": what stands in front of Karman in each step. Every one is drawn in code
// on a 320 by 240 stage, over one of the site's own painted photographs (public/site/guarantee, cropped from
// public/scenes), and Karman himself (the site's Fox) looks out from behind it. A scene plays once when its card
// has its turn (data-on, guarantee-walk.css) and rests as its last picture; with less motion it is drawn finished.
import { useId, type CSSProperties, type ReactNode } from "react";
import type { Feeling } from "@/components/portal/karman/Karman";

const at = (s: number) => ({ "--at": `${s}s` }) as CSSProperties;
const useIds = () => {
  const id = useId().replace(/[^\w-]/g, "");
  return (name: string) => `${id}${name}`;
};

/** The colors every scene shares: wood, paper and screen, each with its own light. */
function Paints({ id }: { id: (name: string) => string }) {
  return (
    <>
      <linearGradient id={id("wood")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#d9a066" />
        <stop offset="0.18" stopColor="#bd8047" />
        <stop offset="1" stopColor="#7d4b23" />
      </linearGradient>
      <linearGradient id={id("post")} x1="0" x2="1">
        <stop offset="0" stopColor="#8a5629" />
        <stop offset="0.4" stopColor="#c98d52" />
        <stop offset="1" stopColor="#6f411d" />
      </linearGradient>
      <linearGradient id={id("paper")} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fffdf7" />
        <stop offset="1" stopColor="#ecdfc8" />
      </linearGradient>
    </>
  );
}

/** A desk's edge along the foot of the picture. */
const Desk = ({ id }: { id: (name: string) => string }) => (
  <g>
    <path d="M0 196h320v44H0z" fill={`url(#${id("wood")})`} />
    <path d="M0 196h320v7H0z" fill="#e8b67c" />
    <g fill="none" stroke="#6f411d" strokeWidth="1.300" opacity="0.5" strokeLinecap="round">
      <path d="M10 214q60-5 118 1t96-2M150 228q50-5 100 0t66-2M20 232q36-4 70 0" />
    </g>
  </g>
);

/** 1. The score report goes into the letterbox, the flag goes up, and day 1 is painted on its side. */
function Send({ day, start }: { day: string; start: number }) {
  const id = useIds();
  return (
    <>
      <defs>
        <Paints id={id} />
        <linearGradient id={id("tin")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fb4f7" />
          <stop offset="0.24" stopColor="#4f7fe0" />
          <stop offset="0.8" stopColor="#2b54b8" />
          <stop offset="1" stopColor="#1f3f91" />
        </linearGradient>
        {/* the letter shows until it is inside: left of the box, or within its mouth */}
        <clipPath id={id("in")}>
          <path d="M0 0h119v240H0zM98 204v-52a21 34 0 0 1 42 0v52z" />
        </clipPath>
      </defs>
      <path d="M186 200h22v44h-22z" fill={`url(#${id("post")})`} />
      <path d="M176 196h42v9h-42z" fill="#6f411d" />
      <path d="M119 118h132a21 34 0 0 1 21 34v52H119z" fill={`url(#${id("tin")})`} />
      <path
        d="M119 124h130a18 28 0 0 1 16 16"
        fill="none"
        stroke="#d3e2ff"
        strokeWidth="3"
        opacity="0.7"
      />
      <path d="M98 204v-52a21 34 0 0 1 42 0v52z" fill="#122152" />
      <path d="M104 200v-46a15 27 0 0 1 30 0v46z" fill="#0b1536" />
      <g clipPath={`url(#${id("in")})`}>
        <g className="gw-letter">
          <g transform="rotate(-4 78 164)">
            <rect
              x="34"
              y="136"
              width="98"
              height="58"
              rx="4"
              fill="#a9946f"
              opacity="0.5"
              transform="translate(2 3)"
            />
            <rect x="34" y="136" width="98" height="58" rx="4" fill={`url(#${id("paper")})`} />
            <rect x="34" y="136" width="98" height="9" rx="4" fill="#2f55c9" />
            <text x="42" y="172" fontSize="25" fill="#1d2a55">
              {start}
            </text>
            <path
              d="M42 181h46M42 187h34"
              stroke="#b9ab90"
              strokeWidth="2.600"
              strokeLinecap="round"
            />
          </g>
        </g>
      </g>
      <path d="M98 204v-52a21 34 0 0 1 42 0v52" fill="none" stroke="#1b3478" strokeWidth="5" />
      <path d="M96 203h46l-14 13H78z" fill="#3a66cc" />
      <path d="M96 203h46" stroke="#a9c4fa" strokeWidth="2" />
      <text
        className="gw-pop"
        style={at(1.5)}
        x="194"
        y="179"
        textAnchor="middle"
        fontSize="28"
        fill="#fff7e6"
      >
        {day}
      </text>
      <g className="gw-flag">
        <path d="M252 158v-46" stroke="#7d1f16" strokeWidth="5" strokeLinecap="round" />
        <path d="M252 108h30l-7 9 7 9h-30z" fill="#e4492f" />
        <path d="M252 108h30l-2.500 3.300H252z" fill="#ff8a6b" />
      </g>
      <circle cx="252" cy="159" r="5" fill="#f1d9a6" />
    </>
  );
}

/** 2. A calendar of every day of the guarantee, filling in one after another without a gap. */
function Days({ days }: { days: number }) {
  const id = useIds();
  const across = 18;
  const greens = ["#86d0ac", "#4db78d", "#2f9c73", "#1b7d5a"];
  return (
    <>
      <defs>
        <Paints id={id} />
      </defs>
      <path d="M62 196h14v46H62zM244 196h14v46h-14z" fill={`url(#${id("post")})`} />
      <rect x="32" y="100" width="256" height="112" rx="9" fill={`url(#${id("wood")})`} />
      <rect x="32" y="100" width="256" height="5" rx="2.500" fill="#f0c48e" />
      <rect x="41" y="110" width="238" height="93" rx="4" fill="#8d7857" opacity="0.6" />
      <rect x="41" y="108" width="238" height="93" rx="4" fill={`url(#${id("paper")})`} />
      <text x="160" y="129" textAnchor="middle" fontSize="19" fill="#23304f">
        {days} days
      </text>
      {Array.from({ length: days }, (_, i) => {
        const place = { x: 53 + (i % across) * 12, y: 137 + Math.floor(i / across) * 12 };
        return (
          <g key={i}>
            <rect {...place} width="9.600" height="9.600" rx="2.400" fill="#dccdb0" />
            <rect
              {...place}
              width="9.600"
              height="9.600"
              rx="2.400"
              className="gw-day"
              style={at(0.5 + i * 0.02)}
              fill={greens[(i * 5 + Math.floor(i / 7)) % greens.length]}
            />
          </g>
        );
      })}
    </>
  );
}

/** 3. Ten answers ticked in the notebook, and the count of the days it was done. */
function Ten({ days, of }: { days: number; of: string }) {
  const id = useIds();
  const steps = [1, 0.18, 0.38, 0.6, 0.82, 1].map((k, i) => (i ? Math.round(days * k) : 1));
  return (
    <>
      <defs>
        <Paints id={id} />
        <clipPath id={id("count")}>
          <rect x="226" y="146" width="66" height="31" />
        </clipPath>
      </defs>
      <Desk id={id} />
      <g transform="rotate(-2.500 126 160)">
        <rect x="38" y="112" width="172" height="96" rx="7" fill="#1f3f91" />
        <rect x="42" y="108" width="166" height="96" rx="5" fill="#b9a57f" />
        <rect x="42" y="106" width="166" height="96" rx="5" fill={`url(#${id("paper")})`} />
        <path d="M54 146h142M54 172h142M54 194h142" stroke="#c7d3ea" strokeWidth="1.400" />
        <text x="58" y="131" fontSize="18" fill="#23304f">
          Daily 10
        </text>
        <g transform="translate(182 123)">
          <circle r="7.500" fill="#ffb21f" />
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              d="M0-10.500v-3.500"
              stroke="#ffb21f"
              strokeWidth="2.800"
              strokeLinecap="round"
              transform={`rotate(${i * 45})`}
            />
          ))}
        </g>
        {Array.from({ length: 10 }, (_, i) => (
          <g key={i} transform={`translate(${69 + (i % 5) * 28} ${154 + Math.floor(i / 5) * 27})`}>
            <circle r="9.500" fill="#fffdf7" stroke="#8fa3cc" strokeWidth="1.800" />
            <g className="gw-tick" style={at(0.5 + i * 0.17)}>
              <circle r="10" fill="#2f9c73" />
              <path
                d="M-4.600.4l3.300 3.400 6-7"
                fill="none"
                stroke="#fff"
                strokeWidth="2.800"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        ))}
      </g>
      <g className="gw-pencil">
        <path d="M0 0l5-12 6 4z" fill="#f3d7a8" />
        <path d="M0 0l2-5 2.600 1.700z" fill="#2b2b38" />
        <path d="M5-12l34-50 6 4-34 50z" fill="#f5b433" />
        <path d="M7.600-10.300l34-50 3.400 2.300-34 50z" fill="#d38f16" />
        <path d="M39-62l4-6 6 4-4 6z" fill="#e8788a" />
      </g>
      {/* a block calendar: the days the Daily 10 was finished */}
      <rect x="222" y="122" width="74" height="78" rx="7" fill="#7d4b23" opacity="0.45" />
      <rect x="222" y="118" width="74" height="78" rx="7" fill={`url(#${id("paper")})`} />
      <path d="M229 118h60a7 7 0 0 1 7 7v15h-74v-15a7 7 0 0 1 7-7z" fill="#e4603f" />
      <path d="M240 113v11M278 113v11" stroke="#d6d9e4" strokeWidth="4" strokeLinecap="round" />
      <g clipPath={`url(#${id("count")})`}>
        <g className="gw-count">
          {steps.map((n, i) => (
            <text key={i} x="259" y={176 + i * 40} textAnchor="middle" fontSize="33" fill="#23304f">
              {n}
            </text>
          ))}
        </g>
      </g>
      <text x="259" y="190" textAnchor="middle" fontSize="11.500" fill="#4c5672">
        {of}
      </text>
    </>
  );
}

/** 4. Ten exam booklets land on the pile, one by one, late in the evening. */
function Exams({ count }: { count: number }) {
  const id = useIds();
  const covers = ["#2f55c9", "#e4603f", "#2f9c73", "#f0a92c", "#6b57c9"];
  return (
    <>
      <defs>
        <Paints id={id} />
        <linearGradient id={id("light")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe2a0" stopOpacity="0.42" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <Desk id={id} />
      <path d="M232 118l-52 80h112l-26-80z" fill={`url(#${id("light")})`} />
      <g fill="none" stroke="#303a5e" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M296 192v-62l-34-32" />
      </g>
      <circle cx="296" cy="130" r="5.500" fill="#4a5686" />
      <path d="M274 194q22-10 44 0v4h-44z" fill="#303a5e" />
      <path d="M255 86l18 12-6 24q-22-1-40-13z" fill="#e4603f" />
      <path d="M255 86l5 3-27 22-6-2z" fill="#ff9a78" />
      <path d="M227 109q18 12 40 13-6 6-16 4-16-4-24-17z" fill="#fff0c4" />
      {Array.from({ length: count }, (_, i) => {
        const x = 24 + [0, 5, -3, 4, 1, -4, 6, 0, -2, 3][i % 10];
        const y = 186.5 - i * 10.2;
        const n = i + 1;
        return (
          <g key={i} className="gw-book" style={at(0.35 + i * 0.2)}>
            <rect x={x + 3} y={y + 1.6} width="106" height="7.400" fill="#fff7e6" />
            <path
              d={`M${x + 8} ${y + 4}h100M${x + 8} ${y + 6.5}h100`}
              stroke="#cdbd9d"
              strokeWidth="0.800"
            />
            <rect x={x} y={y} width="112" height="2.200" rx="1" fill={covers[i % 5]} />
            <rect x={x} y={y + 8} width="112" height="2" rx="1" fill={covers[i % 5]} />
            <path d={`M${x + 1} ${y}h15v10h-15q-3-5 0-10z`} fill={covers[i % 5]} />
            <text x={x + 8.5} y={y + 8.2} textAnchor="middle" fontSize="8.500" fill="#fff">
              {n}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** 5. Test day: a question answered on the laptop, then the new score with its report ready to send. */
function Sat({ label, end }: { label: string; end: number }) {
  const id = useIds();
  return (
    <>
      <defs>
        <Paints id={id} />
        <linearGradient id={id("lid")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfe3ee" />
          <stop offset="1" stopColor="#9ba3b8" />
        </linearGradient>
      </defs>
      <Desk id={id} />
      <rect x="126" y="86" width="172" height="112" rx="9" fill={`url(#${id("lid")})`} />
      <rect x="131" y="91" width="162" height="102" rx="5" fill="#141a33" />
      <rect x="135" y="95" width="154" height="94" rx="3" fill="#fffdf7" />
      <g className="gw-test">
        <path d="M135 95h154v14H135z" fill="#2f55c9" />
        <rect x="196" y="99" width="32" height="6" rx="3" fill="#fff" opacity="0.9" />
        <g stroke="#c3bba8" strokeWidth="3.200" strokeLinecap="round">
          <path d="M143 120h58M143 129h54M143 138h60M143 147h48M143 156h57M143 165h40" />
        </g>
        <path d="M209 114v68" stroke="#dcd3c0" strokeWidth="1.500" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(217 ${115 + i * 17})`}>
            <rect width="64" height="13" rx="4" fill="none" stroke="#a7adbf" strokeWidth="1.500" />
            <circle cx="8" cy="6.500" r="3" fill="none" stroke="#a7adbf" strokeWidth="1.400" />
            <path d="M16 6.500h34" stroke="#c3bba8" strokeWidth="2.600" strokeLinecap="round" />
          </g>
        ))}
        <g className="gw-choose" style={at(0.9)}>
          <rect
            x="217"
            y="149"
            width="64"
            height="13"
            rx="4"
            fill="#dbe6ff"
            stroke="#2f55c9"
            strokeWidth="2"
          />
          <circle cx="225" cy="155.500" r="3.400" fill="#2f55c9" />
          <path d="M233 155.500h34" stroke="#2f55c9" strokeWidth="2.600" strokeLinecap="round" />
        </g>
      </g>
      <g className="gw-score">
        <rect x="135" y="95" width="154" height="94" rx="3" fill="#fffdf7" />
        <text x="212" y="118" textAnchor="middle" fontSize="13" fill="#4c5672">
          {label}
        </text>
        <text x="212" y="153" textAnchor="middle" fontSize="38" fill="#1d2a55">
          {end}
        </text>
        <g className="gw-up">
          <rect x="176" y="163" width="72" height="19" rx="9.500" fill="#f5b433" />
          <path
            d="M212 178v-10.500M207.500 171.500l4.500-4.500 4.500 4.500"
            fill="none"
            stroke="#2b2216"
            strokeWidth="2.600"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
      <path d="M108 198h208l-8 9H116z" fill="#c4cad9" />
      <path d="M108 198h208v2.500H108z" fill="#eef0f6" />
      <path d="M192 198h40l-3 4h-34z" fill="#8d95ab" />
    </>
  );
}

/** The Cohort's and Private's middle step: the three things that are counted, drawn on the class board. */
function Board({ rows }: { rows: readonly { name: string; value: string; share: number }[] }) {
  const id = useIds();
  return (
    <>
      <defs>
        <Paints id={id} />
      </defs>
      <path d="M70 200l-14 44h12l14-44zM250 200l14 44h-12l-14-44z" fill={`url(#${id("post")})`} />
      <rect x="30" y="96" width="260" height="118" rx="8" fill={`url(#${id("wood")})`} />
      <rect x="30" y="96" width="260" height="4" rx="2" fill="#f0c48e" />
      <rect x="39" y="105" width="242" height="98" rx="3" fill="#24443c" />
      <path
        d="M46 196q60-10 120-2t108-6"
        stroke="#fff"
        strokeWidth="9"
        opacity="0.05"
        fill="none"
      />
      {rows.map((r, i) => (
        <g key={r.name} transform={`translate(52 ${123 + i * 30})`}>
          <text fontSize="12.500" fill="#f3efe2">
            {r.name}
          </text>
          <text
            x="216"
            fontSize="12.500"
            textAnchor="end"
            fill="#ffd77f"
            className="gw-pop"
            style={at(0.9 + i * 0.6)}
          >
            {r.value}
          </text>
          <path d="M1 9h214" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.16" />
          <path
            d={`M1 9h${Math.round(214 * r.share)}`}
            pathLength={1}
            className="gw-chalk"
            style={at(0.45 + i * 0.6)}
            stroke={["#a8d5ff", "#ffc9d6", "#c4ecb9"][i]}
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      ))}
      <rect x="96" y="210" width="128" height="7" rx="3" fill="#8a5629" />
      <path d="M116 209h18" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M142 209h11" stroke="#ffc9d6" strokeWidth="5" strokeLinecap="round" />
    </>
  );
}

export type SceneName = "send" | "days" | "ten" | "exams" | "sat" | "class";

/** Where Karman looks out from in each scene (percent of the picture), and what he feels there. */
export const STAGE: Record<
  SceneName,
  { left: number; foot: number; feeling: Feeling; lasts: number }
> = {
  send: { left: 61, foot: 45, feeling: "hopeful", lasts: 2.9 },
  days: { left: 50, foot: 53, feeling: "glad", lasts: 3.2 },
  ten: { left: 40, foot: 51, feeling: "focused", lasts: 3.4 },
  exams: { left: 61, foot: 9, feeling: "sleepy", lasts: 3.6 },
  sat: { left: 20, foot: 9, feeling: "proud", lasts: 4.6 },
  class: { left: 50, foot: 55, feeling: "curious", lasts: 3.6 },
};

export interface SceneWords {
  day: string;
  /** The made-up student's first score, and the one they finish with. */
  start: number;
  end: number;
  days: number;
  daily: number;
  of: string;
  exams: number;
  score: string;
  board: readonly { name: string; value: string; share: number }[];
}

export function Scene({ name, words: w }: { name: SceneName; words: SceneWords }) {
  const drawn: Record<SceneName, ReactNode> = {
    send: <Send day={w.day} start={w.start} />,
    days: <Days days={w.days} />,
    ten: <Ten days={w.daily} of={w.of} />,
    exams: <Exams count={w.exams} />,
    sat: <Sat label={w.score} end={w.end} />,
    class: <Board rows={w.board} />,
  };
  return (
    <svg
      className="gw-prop"
      viewBox="0 0 320 240"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      {drawn[name]}
    </svg>
  );
}
