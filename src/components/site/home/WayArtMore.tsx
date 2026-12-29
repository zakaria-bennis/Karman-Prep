// The newest of the ten pictures (WayArt.tsx, founder's round of 2026-12-28): the time trial, a video lesson, help
// after hours and the parent portal. Same ink, cream and one accent as the others; how they move is in ways-more.css.
import { at, type ArtWords } from "./WayArt";

/** Where the stopwatch stands in its picture: the fire is lit round the same circle (WayFire.tsx). */
export const WATCH = { x: 100, y: 138, r: 58 };

/** The three rounds: how wide the row of the same questions is in each. Drawn to be seen at once, so it narrows more
 *  than the rounds themselves do, and no number is given. */
const ROUNDS = [134, 108, 82];
const QUESTIONS = 5;

/** The same questions, all still right, in less and less time: each row is the one above it, squeezed. */
export function TimeTrial({ w }: { w: ArtWords }) {
  const { x, y, r } = WATCH;
  return (
    <>
      <ellipse className="g-drop" cx={x} cy="206" rx="46" ry="5" />
      <rect className="g-ink" x={x - 7} y="66" width="14" height="18" rx="3" />
      <rect className="g-ink" x={x - 14} y="57" width="28" height="12" rx="5" />
      <rect
        className="g-ink"
        x={x - 6}
        y="68"
        width="12"
        height="14"
        rx="4"
        transform={`rotate(42 ${x} ${y})`}
      />
      <circle className="g-ink" cx={x} cy={y} r={r} />
      <circle className="g-card" cx={x} cy={y} r={r - 9} />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          className={i % 3 === 0 ? "g-line" : "g-thin"}
          d={`M${x} ${y - 42}v6`}
          transform={`rotate(${i * 30} ${x} ${y})`}
        />
      ))}
      <g transform={`translate(${x} ${y})`}>
        <g className="g5-hand">
          <path className="g-line" d="M0 8v-40" />
        </g>
      </g>
      <circle className="g-acc g-edge" cx={x} cy={y} r="5.5" />

      <rect className="g-card" x="212" y="24" width="160" height="174" rx="12" />
      <text className="g-label" x="292" y="50">
        {w.same}
      </text>
      {ROUNDS.map((wide, n) => (
        <g key={n} transform={`translate(225 ${62 + n * 34})`}>
          {/* the time this round no longer takes */}
          {n ? (
            <path
              className="g5-was"
              d={`M${wide + 3} 1.500H${ROUNDS[0] - 8}a7 7 0 0 1 7 7v9a7 7 0 0 1-7 7H${wide + 3}`}
            />
          ) : null}
          {/* the round as it will be, pale, so the card says it before a single tick */}
          <g className="g5-plan">
            {Array.from({ length: QUESTIONS }, (_, q) => (
              <rect
                key={q}
                className="g-acc"
                x={(q * wide) / QUESTIONS + 1}
                y="0"
                width={wide / QUESTIONS - 2}
                height="26"
                rx={n === 2 ? 5 : 6.5}
              />
            ))}
          </g>
          <g className={`g5-r${n}`}>
            {Array.from({ length: QUESTIONS }, (_, q) => {
              const cell = wide / QUESTIONS;
              return (
                <g key={q}>
                  <rect
                    className="g-acc"
                    x={q * cell + 1}
                    y="0"
                    width={cell - 2}
                    height="26"
                    rx={n === 2 ? 5 : 6.5}
                  />
                  <path
                    className="g-cut"
                    d={`M${q * cell + cell / 2 - 4.5} 13.5l3.300 3.300 5.700-7.200`}
                  />
                </g>
              );
            })}
          </g>
        </g>
      ))}
      {/* the time saved, as an arrow back from where the first round ended */}
      <path className="g-accline" d="M240 179h-13M233 173l-6 6 6 6" />
      <text className="g-label g5-lessword" x="250" y="185">
        {w.less}
      </text>
    </>
  );
}

/** A lesson playing: the graph is drawn while the video runs, and the two answers light up where the lines cross. */
export function VideoLesson() {
  return (
    <>
      <rect className="g-drop" x="30" y="24" width="266" height="182" rx="14" />
      <rect className="g-card" x="24" y="16" width="266" height="182" rx="14" />
      <rect className="g-board" x="34" y="26" width="246" height="134" rx="8" />
      <path className="g-thin" d="M56 144H262M100 38V152" />
      {[140, 180, 220].map((x) => (
        <path key={x} className="g-thin" d={`M${x} 140v8`} />
      ))}
      <path className="g-line g8-line" pathLength={1} d="M66 140.100L252 56.400" />
      <path className="g-accline g8-curve" pathLength={1} d="M112 44Q160 212 208 44" />
      {[
        [136.7, 108.3],
        [195.6, 81.8],
      ].map(([x, y], i) => (
        <circle key={x} className="g-acc g-edge g8-dot" style={at(i * 0.45)} cx={x} cy={y} r="7" />
      ))}
      <circle className="g-acc" cx="48" cy="179" r="12" />
      <path className="g8-play" d="M44.500 173l9.500 6-9.500 6z" />
      <rect className="g-shade" x="72" y="176" width="204" height="6" rx="3" />
      <rect className="g-acc g8-played" x="72" y="176" width="204" height="6" rx="3" />
      <circle className="g-ink g8-head" cx="72" cy="179" r="6.5" />
    </>
  );
}

/** Late at night: a question goes out, and the answer is written straight back. */
export function AfterHours({ w }: { w: ArtWords }) {
  return (
    <>
      <path className="g-acc g9-moon" d="M66 30a30 30 0 1 0 28 41a25 25 0 0 1-28-41z" />
      {[
        [34, 112, 2.6],
        [84, 136, 2],
        [272, 40, 2.6],
        [292, 92, 2],
        [40, 168, 2],
        [280, 150, 2.6],
      ].map(([x, y, r], i) => (
        <circle key={x} className="g-inkbar g9-star" style={at(i * 0.5)} cx={x} cy={y} r={r} />
      ))}
      <rect className="g-drop" x="114" y="18" width="144" height="196" rx="22" />
      <rect className="g-card" x="108" y="10" width="144" height="196" rx="22" />
      <text className="g-label" x="180" y="38">
        {w.hour}
      </text>
      <g className="g9-ask">
        <path
          className="g-acc"
          d="M156 52h70a15 15 0 0 1 15 15v19a4 4 0 0 1-4 4h-81a15 15 0 0 1-15-15v-8a15 15 0 0 1 15-15z"
        />
        <text className="g-badge g9-word" x="191" y="76">
          {w.ask}
        </text>
      </g>
      <g className="g9-back">
        <path
          className="g-shade"
          d="M134 106h78a15 15 0 0 1 15 15v44a15 15 0 0 1-15 15h-89a4 4 0 0 1-4-4v-55a15 15 0 0 1 15-15z"
        />
        {[80, 86, 52].map((long, i) => (
          <path
            key={long}
            className="g-line g9-write"
            pathLength={1}
            style={at(1.9 + i * 0.6)}
            d={`M132 ${124 + i * 18}h${long}`}
          />
        ))}
      </g>
      <g className="g9-ai">
        <circle className="g-ink" cx="119" cy="184" r="13" />
        <text className="g-badge g9-aiword" x="119" y="188.500">
          {w.ai}
        </text>
      </g>
    </>
  );
}

/** What the student finishes on their phone shows up on their parents' phone. */
export function ParentPortal({ w }: { w: ArtWords }) {
  return (
    <>
      {[
        [22, w.you],
        [178, w.parents],
      ].map(([x, name], phone) => (
        <g key={name} transform={`translate(${x} 0)`}>
          <rect className="g-drop" x="6" y="22" width="120" height="188" rx="20" />
          <rect className="g-card" x="0" y="14" width="120" height="188" rx="20" />
          <text className="g-label" x="60" y="45">
            {name}
          </text>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <circle className="g-ringthin" cx="26" cy={80 + i * 42} r="12" />
              <rect
                className="g-shade"
                x="48"
                y={70 + i * 42}
                width={[54, 42, 50][i]}
                height="7"
                rx="3.5"
              />
              <rect
                className="g-shade"
                x="48"
                y={83 + i * 42}
                width={[36, 50, 30][i]}
                height="7"
                rx="3.5"
              />
            </g>
          ))}
          <g className={phone ? "g10-done g10-told" : "g10-done"}>
            {[0, 1, 2].map((i) => (
              <g key={i}>
                <circle className="g-acc" cx="26" cy={80 + i * 42} r="13.5" />
                <path className="g-cut" d={`M20 ${80.5 + i * 42}l4.500 4.500 8-9.500`} />
              </g>
            ))}
          </g>
        </g>
      ))}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <path className="g-thin g10-way" d={`M146 ${80 + i * 42}h28`} />
          <circle
            className="g-acc g10-goes"
            style={at(0.45 + i * 1.6)}
            cx="146"
            cy={80 + i * 42}
            r="5"
          />
        </g>
      ))}
    </>
  );
}
