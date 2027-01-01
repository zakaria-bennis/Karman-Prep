// The pictures for "Ten ways we raise your score" (founder, 2026-11-11: detailed objects and real moving diagrams,
// specific to each method, no people, one accent color each; ten of them since 2026-12-28). Drawn in code. Each is a
// 320 by 220 scene; the motion is in ways-motion.css and ways-more.css and plays while the card is on screen. The
// newest four are in WayArtMore.tsx. Every label is passed in from site-copy.ts. The only numbers shown are true for
// every student: three in a row, and the days a missed skill comes back.
import type { CSSProperties, ReactNode } from "react";
import { list } from "@/lib/marketing/site-copy-format";
import { AfterHours, ParentPortal, TimeTrial, VideoLesson } from "./WayArtMore";

export interface ArtWords {
  today: string;
  back1: string;
  back2: string;
  back3: string;
  row: string;
  right: string;
  wrong: string;
  slip: string;
  same: string;
  less: string;
  score: string;
  reading: string;
  math: string;
  turn: string;
  hour: string;
  ask: string;
  ai: string;
  you: string;
  parents: string;
}

/** The ten, in the order of their words in site-copy.ts (section 6). */
export const WAYS = [
  "practice",
  "video",
  "explain",
  "daily",
  "challenge",
  "trial",
  "exam",
  "live",
  "night",
  "parents",
] as const;
export type Way = (typeof WAYS)[number];

const LABELS = [
  "today",
  "back1",
  "back2",
  "back3",
  "row",
  "right",
  "wrong",
  "slip",
  "same",
  "less",
  "score",
  "reading",
  "math",
  "turn",
  "hour",
  "ask",
  "ai",
  "you",
  "parents",
] as const satisfies readonly (keyof ArtWords)[];

/** The pictures' labels, from the "art words" line of site-copy section 6, in their order there. */
export function artWords(line: string | undefined): ArtWords {
  const words = list(line);
  return Object.fromEntries(LABELS.map((k, i) => [k, words[i]])) as unknown as ArtWords;
}

export const at = (s: number): CSSProperties => ({ animationDelay: `${s}s` });
export const Tick = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path
    className="g-tick"
    pathLength={1}
    d={`M${x - 5 * s} ${y}l${4 * s} ${4 * s} ${7 * s} ${-8 * s}`}
  />
);

/** Where the ten cards of the Daily 10 stand, and which of them was missed. */
const TEN = (i: number) => 30 + i * 28;
const MISSED = 3;

/** The picture's own frame: the two with a card of words beside the object are wider, so the words can be read. */
export const wayBox = (way: Way) =>
  way === "trial" ? "0 0 376 220" : way === "exam" ? "8 0 368 220" : "0 0 320 220";

export function wayArt(way: Way, w: ArtWords): ReactNode {
  switch (way) {
    /* Skill practice: three right in a row, and the marker climbs a level */
    case "practice":
      return (
        <>
          <rect className="g-ink" x="44" y="22" width="7" height="178" rx="3.5" />
          <rect className="g-ink" x="121" y="22" width="7" height="178" rx="3.5" />
          {[0, 1, 2, 3, 4].map((r) => (
            <g key={r}>
              <rect className="g-shade" x="51" y={40 + r * 34} width="70" height="14" rx="7" />
              <rect
                className={r > 1 ? "g-acc" : r === 1 ? "g-acc g1-rung" : "g-none"}
                x="51"
                y={38 + r * 34}
                width="70"
                height="14"
                rx="7"
              />
              <text className="g-num" x="146" y={50 + r * 34}>
                {5 - r}
              </text>
            </g>
          ))}
          <g className="g1-mark">
            <ellipse className="g-drop" cx="86" cy="128" rx="15" ry="4" />
            <circle className="g-acc g-edge" cx="86" cy="112" r="14" />
            <path className="g-shine" d="M77 106a11 11 0 0 1 12-6" />
            <path className="g-cut" d="M80 112l4.5 4.5 8-9" />
          </g>
          <text className="g-label" x="238" y="62">
            {w.row}
          </text>
          {[0, 1, 2].map((i) => (
            <g key={i} className="g1-box" style={at(0.5 + i * 0.6)}>
              <rect className="g-card" x={186 + i * 38} y="76" width="30" height="30" rx="8" />
              <g className="g1-tick" style={at(0.5 + i * 0.6)}>
                <Tick x={200 + i * 38} y={91} />
              </g>
            </g>
          ))}
          <g className="g1-up">
            <path className="g-accline" d="M238 168v-36M224 144l14-14 14 14" />
          </g>
        </>
      );
    /* Written explanations: the wrong choice is struck, the right one lit, the steps written out */
    case "explain":
      return (
        <>
          <rect className="g-drop" x="30" y="24" width="266" height="182" rx="14" />
          <rect className="g-card" x="24" y="16" width="266" height="182" rx="14" />
          <rect className="g-shade" x="40" y="32" width="200" height="7" rx="3.5" />
          <rect className="g-shade" x="40" y="45" width="232" height="7" rx="3.5" />
          <rect className="g-shade" x="40" y="58" width="150" height="7" rx="3.5" />
          {["A", "B", "C", "D"].map((c, i) => (
            <g key={c}>
              <rect
                className={i === 2 ? "g-chip g2-right" : "g-chip"}
                x={40 + i * 60}
                y="76"
                width="50"
                height="24"
                rx="12"
              />
              <text
                className={i === 2 ? "g-letter g2-rightletter" : "g-letter"}
                x={65 + i * 60}
                y="93"
              >
                {c}
              </text>
            </g>
          ))}
          <path className="g-line g2-strike" pathLength={1} d="M96 88h58" />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <circle
                className="g-acc g2-badge"
                style={at(1.4 + i * 0.9)}
                cx="50"
                cy={124 + i * 24}
                r="9"
              />
              <text className="g-badge g2-badge" style={at(1.4 + i * 0.9)} x="50" y={128 + i * 24}>
                {i + 1}
              </text>
              <path
                className="g-line g2-write"
                pathLength={1}
                style={at(1.5 + i * 0.9)}
                d={`M68 ${124 + i * 24}h${[150, 196, 112][i]}`}
              />
            </g>
          ))}
          <path className="g-accline g2-note" pathLength={1} d="M276 114v58" />
        </>
      );
    /* The Daily 10: today's ten, and the one that was missed coming back on the days it really does
       (comesBack, lib/play/reviews.ts). The card stands on the line the whole way. */
    case "daily":
      return (
        <>
          {Array.from({ length: 10 }, (_, i) =>
            i === MISSED ? (
              <rect
                key={i}
                className="g3-gap"
                x={TEN(i) - 11}
                y="24"
                width="22"
                height="29"
                rx="5"
              />
            ) : (
              <g key={i}>
                <rect className="g-card" x={TEN(i) - 11} y="24" width="22" height="29" rx="5" />
                <g className="g3-ten" style={at(0.15 + i * 0.13)}>
                  <rect className="g-acc" x={TEN(i) - 11} y="24" width="22" height="29" rx="5" />
                  <path className="g-cut" d={`M${TEN(i) - 5} 39l3.500 3.500 6.500-7.500`} />
                </g>
              </g>
            )
          )}
          <path className="g-line" d="M22 146h280" />
          <path className="g3-road" pathLength={1} d="M40 146H284" />
          {[
            [40, w.today],
            [108, w.back1],
            [190, w.back2],
            [284, w.back3],
          ].map(([x, label]) => (
            <g key={label}>
              <path className="g-line" d={`M${x} 146v11`} />
              <text className="g-label" x={x} y="180">
                {label}
              </text>
            </g>
          ))}
          <g className="g3-token">
            <rect className="g-card" x="-11" y="-29" width="22" height="29" rx="5" />
            <path className="g3-x g3-cross" d="M-4.500 -19l9 9M4.500 -19l-9 9" />
            <g className="g3-right">
              <rect className="g-acc" x="-11" y="-29" width="22" height="29" rx="5" />
              <path className="g-cut" d="M-5 -14l3.500 3.500 6.500-7.500" />
            </g>
          </g>
        </>
      );
    /* The Challenge: the same two questions for everyone, and how everyone did */
    case "challenge":
      return (
        <>
          <g className="g4-cup">
            <ellipse className="g-drop" cx="82" cy="196" rx="38" ry="5" />
            <path className="g-thin" d="M52 62h-14a16 16 0 0 0 16 26M112 62h14a16 16 0 0 1-16 26" />
            <path className="g-acc g-edge" d="M50 44h64v38a32 32 0 0 1-64 0z" />
            <path className="g-shadeacc" d="M96 44h18v38a32 32 0 0 1-22 30c8-8 4-40 4-68z" />
            <path className="g-shine" d="M60 54v26a22 22 0 0 0 6 14" />
            <path
              className="g-cut"
              d="M82 60l4 9 10 1-7.5 7 2.2 10-8.7-5-8.7 5 2.2-10-7.5-7 10-1z"
            />
            <rect className="g-ink" x="76" y="114" width="12" height="30" />
            <path className="g-ink" d="M58 144h48l6 16H52z" />
            <rect className="g-ink" x="44" y="160" width="76" height="22" rx="5" />
            <rect className="g-shine2" x="52" y="166" width="60" height="4" rx="2" />
          </g>
          <rect className="g-card" x="164" y="26" width="134" height="170" rx="12" />
          <text className="g-small" x="176" y="50">
            {w.right}
          </text>
          <rect className="g-shade" x="176" y="58" width="110" height="12" rx="6" />
          <rect className="g-acc g4-bar" x="176" y="58" width="110" height="12" rx="6" />
          <text className="g-small" x="176" y="98">
            {w.wrong}
          </text>
          <rect className="g-shade" x="176" y="106" width="110" height="12" rx="6" />
          <rect className="g-inkbar g4-bar2" x="176" y="106" width="110" height="12" rx="6" />
          <text className="g-small" x="176" y="146">
            {w.slip}
          </text>
          {["A", "B", "C", "D"].map((c, i) => (
            <g key={c}>
              <rect
                className={i === 1 ? "g-chip g4-slip" : "g-chip"}
                x={176 + i * 28}
                y="156"
                width="24"
                height="24"
                rx="8"
              />
              <text className="g-letter" x={188 + i * 28} y="173">
                {c}
              </text>
            </g>
          ))}
        </>
      );
    case "trial":
      return <TimeTrial w={w} />;
    case "video":
      return <VideoLesson />;
    case "night":
      return <AfterHours w={w} />;
    case "parents":
      return <ParentPortal w={w} />;
    /* Full-length practice tests: the booklet, and the score report it turns into */
    case "exam":
      return (
        <>
          <rect className="g-drop" x="34" y="34" width="118" height="168" rx="8" />
          <rect className="g-card" x="38" y="30" width="118" height="164" rx="8" />
          <rect className="g-card" x="32" y="24" width="118" height="164" rx="8" />
          <rect className="g-card" x="26" y="18" width="118" height="164" rx="8" />
          <rect className="g-ink" x="26" y="18" width="12" height="164" rx="6" />
          <rect className="g-shade" x="50" y="34" width="78" height="8" rx="4" />
          <rect className="g-shade" x="50" y="48" width="52" height="8" rx="4" />
          {Array.from({ length: 20 }, (_, i) => (
            <circle
              key={i}
              className={[1, 6, 8, 15, 17].includes(i) ? "g-acc g6-bubble" : "g-ringthin"}
              style={at([1, 6, 8, 15, 17].indexOf(i) * 0.4)}
              cx={58 + (i % 4) * 22}
              cy={78 + Math.floor(i / 4) * 21}
              r="6.5"
            />
          ))}
          <path className="g-accline g6-go" d="M160 110h18M170 100l10 10-10 10" />
          <rect className="g-drop" x="198" y="28" width="164" height="170" rx="12" />
          <rect className="g-card" x="194" y="22" width="164" height="170" rx="12" />
          <circle className="g-ringsoft" cx="276" cy="68" r="31" />
          <circle className="g-arc g6-ring" pathLength={1} cx="276" cy="68" r="31" />
          <text className="g-small" x="276" y="73" textAnchor="middle">
            {w.score}
          </text>
          {[w.reading, w.math].map((part, i) => (
            <g key={part} transform={`translate(206 ${128 + i * 36})`}>
              <text className="g-small" x="0" y="0">
                {part}
              </text>
              <rect className="g-shade" x="0" y="7" width="140" height="10" rx="5" />
              <rect
                className="g-acc g6-bar"
                style={at(i * 0.5)}
                x="0"
                y="7"
                width="140"
                height="10"
                rx="5"
              />
            </g>
          ))}
        </>
      );
    /* Live teaching: six seats, one board, and the turn passing from seat to seat */
    case "live":
      return (
        <>
          <rect className="g-drop" x="24" y="24" width="282" height="182" rx="14" />
          <rect className="g-card" x="18" y="16" width="282" height="182" rx="14" />
          {/* the shared board: one equation, solved a line at a time */}
          <rect className="g-board" x="28" y="26" width="164" height="134" rx="8" />
          <text className="g-math g7-step" x="110" y="58">
            x² + 5x + 6 = 0
          </text>
          <text className="g-math g7-step" style={at(1.3)} x="110" y="94">
            (x + 2)(x + 3) = 0
          </text>
          <text className="g-math g-mathacc g7-step" style={at(2.6)} x="110" y="132">
            x = −2 or −3
          </text>
          <path className="g-accline g7-under" pathLength={1} style={at(3.5)} d="M52 142h116" />
          {/* the six seats down the side; the ring is whose turn it is */}
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i}>
              <rect
                className="g-seat"
                x={200 + (i % 2) * 48}
                y={26 + Math.floor(i / 2) * 46}
                width="42"
                height="40"
                rx="8"
              />
              <circle
                className="g-seatdot"
                cx={221 + (i % 2) * 48}
                cy={46 + Math.floor(i / 2) * 46}
                r="9"
              />
            </g>
          ))}
          <rect className="g-turn g7-turn" x="200" y="26" width="42" height="40" rx="8" />
          {/* the call's bar: microphone, camera, share, and the way out */}
          <rect className="g-ink" x="28" y="168" width="264" height="22" rx="11" />
          <rect className="g-dot" x="46" y="173" width="6" height="9" rx="3" />
          <path className="g-barline" d="M43 179a6 6 0 0 0 12 0M49 185v2" />
          <rect className="g-dot" x="72" y="174" width="12" height="10" rx="2.5" />
          <path className="g-dot" d="M85 178l6-3v8l-6-3z" />
          <rect className="g-barbox" x="108" y="173" width="14" height="11" rx="2" />
          <path className="g-barline" d="M115 181v-5M112.5 178l2.5-2.5 2.5 2.5" />
          <text className="g-bartext" x="172" y="184">
            {w.turn}
          </text>
          <rect className="g-leave" x="252" y="172" width="30" height="14" rx="7" />
        </>
      );
  }
}
