// Pictures for the Zoom set-up guide (SetupGuide.tsx), drawn in code: a simple, bright sketch of
// the Zoom web settings with the exact switch picked out. Not Zoom's screenshots or artwork; every
// menu and switch name is Zoom's own wording from its help centre (checked 2026-11-30, see
// src/lib/tutor-portal/zoom-setup.ts). A real screenshot replaces a drawing by adding its file to
// ZOOM_SHOTS below (public/tutor/zoom-guide/<step>.png), with nothing else to change.
import { useId, type ReactElement, type ReactNode } from "react";
import type { SetupKey } from "@/lib/tutor-portal/zoom-setup";
import t from "./tutor.module.css";

/** Real screenshots, once the founder captures them from his own account. */
export const ZOOM_SHOTS: Partial<Record<SetupKey, string>> = {};

const INK = "#1d2a36";
const MUTE = "#7b8794";
const LINE = "#e3e8ee";
const BLUE = "#2f8bff";
const PAGE = "#ffffff";
const SIDE = "#f4f6f9";

type Box = { x: number; y: number; w: number; h: number };

/** The highlight: the rest of the picture dimmed, the target softly tinted, and a pointer on it.
 *  No outline: the founder never wants a colored edge around a card or row. */
function Spot({ x, y, w, h }: Box) {
  const hole = `M${x + 8} ${y}h${w - 16}a8 8 0 0 1 8 8v${h - 16}a8 8 0 0 1-8 8h-${w - 16}a8 8 0 0 1-8-8v-${h - 16}a8 8 0 0 1 8-8z`;
  const tipX = x + w - 30;
  const tipY = y + h - 10;
  return (
    <g>
      <path d={`M0 0H360V240H0Z${hole}`} fillRule="evenodd" fill="rgb(16 24 36 / 0.42)" />
      <path d={hole} fill="var(--accent)" fillOpacity={0.16} />
      <g className={t.zoomPoint}>
        <path
          d={`M${tipX} ${tipY}l0 22 6-5 4 9 4-2-4-9 8-1z`}
          fill="#ffffff"
          stroke={INK}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </g>
    </g>
  );
}

function Toggle({ x, y, on }: { x: number; y: number; on: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={30} height={17} rx={8.5} fill={on ? BLUE : "#c9d1da"} />
      <circle cx={on ? x + 21.5 : x + 8.5} cy={y + 8.5} r={6.5} fill={PAGE} />
    </g>
  );
}

function Check({ x, y, on }: { x: number; y: number; on: boolean }) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={15}
        height={15}
        rx={3}
        fill={on ? BLUE : PAGE}
        stroke={on ? BLUE : "#b6c0cb"}
      />
      {on && (
        <path d={`M${x + 3.5} ${y + 7.5}l3 3 5-6`} stroke={PAGE} strokeWidth={2} fill="none" />
      )}
    </g>
  );
}

function Radio({ x, y, on }: { x: number; y: number; on: boolean }) {
  return (
    <g>
      <circle
        cx={x + 7}
        cy={y + 7}
        r={7}
        fill={PAGE}
        stroke={on ? BLUE : "#b6c0cb"}
        strokeWidth={1.5}
      />
      {on && <circle cx={x + 7} cy={y + 7} r={3.5} fill={BLUE} />}
    </g>
  );
}

const T = ({
  x,
  y,
  s = 12,
  w = 400,
  c = INK,
  children,
}: {
  x: number;
  y: number;
  s?: number;
  w?: number;
  c?: string;
  children: string;
}) => (
  <text x={x} y={y} fontSize={s} fontWeight={w} fill={c}>
    {children}
  </text>
);

/** Zoom's web settings: the side menu, Settings open on the Recording tab. */
function Settings({ section, children }: { section: string; children: ReactNode }) {
  return (
    <g>
      <rect x={0} y={0} width={360} height={240} rx={14} fill={PAGE} />
      <rect x={0} y={0} width={104} height={240} rx={14} fill={SIDE} />
      <rect x={90} y={0} width={14} height={240} fill={SIDE} />
      {[["Meetings"], ["Webinars"], ["Recordings and", "Transcripts"], ["Settings"]].map((m, i) => {
        const on = m[0] === "Settings";
        return (
          <g key={m[0]}>
            {on && <rect x={8} y={26 + i * 30} width={88} height={24} rx={7} fill="#e2ecfb" />}
            {m.map((part, j) => (
              <T
                key={part}
                x={16}
                y={(m.length > 1 ? 37 : 42) + i * 30 + j * 11}
                s={m.length > 1 ? 9.5 : 11}
                w={on ? 700 : 400}
                c={on ? BLUE : INK}
              >
                {part}
              </T>
            ))}
          </g>
        );
      })}
      <T x={120} y={30} s={15} w={700}>
        Settings
      </T>
      <T x={120} y={54} s={11} w={700} c={BLUE}>
        Recording
      </T>
      <rect x={120} y={59} width={56} height={2.5} rx={1} fill={BLUE} />
      <rect x={120} y={66} width={224} height={1} fill={LINE} />
      <T x={120} y={88} s={11} w={700} c={MUTE}>
        {section}
      </T>
      {children}
    </g>
  );
}

function Plans() {
  const plans = [
    { name: "Basic", x: 16, lines: ["Free"] },
    { name: "Pro", x: 128, lines: ["Cloud Recording", "Audio transcript"] },
    { name: "Business", x: 240, lines: ["Cloud Recording", "Audio transcript"] },
  ];
  return (
    <g>
      <rect x={0} y={0} width={360} height={240} rx={14} fill="#f4f8ff" />
      {plans.map((p) => (
        <g key={p.name}>
          <rect x={p.x} y={40} width={104} height={160} rx={12} fill={PAGE} stroke={LINE} />
          <T x={p.x + 14} y={72} s={16} w={700}>
            {p.name}
          </T>
          {p.lines.map((l, i) => (
            <g key={l}>
              {p.name !== "Basic" && (
                <circle cx={p.x + 18} cy={100 + i * 24} r={5} fill="var(--good, #2fa36b)" />
              )}
              <T x={p.x + (p.name === "Basic" ? 14 : 28)} y={104 + i * 24} s={9.5} c={MUTE}>
                {l}
              </T>
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

function Cloud() {
  return (
    <Settings section="General">
      <T x={120} y={118} s={12} w={600}>
        Cloud Recording
      </T>
      <Toggle x={310} y={106} on />
      <rect x={120} y={146} width={150} height={8} rx={4} fill={LINE} />
      <rect x={120} y={164} width={110} height={8} rx={4} fill={LINE} />
      <T x={120} y={204} s={12} c={MUTE}>
        Automatic recording
      </T>
      <Toggle x={310} y={192} on={false} />
    </Settings>
  );
}

function Transcript() {
  return (
    <Settings section="Advanced cloud recording settings">
      <Check x={120} y={106} on />
      <T x={144} y={118} s={12} w={600}>
        Create audio transcript
      </T>
      <Check x={120} y={146} on={false} />
      <rect x={144} y={150} width={140} height={8} rx={4} fill={LINE} />
      <Check x={120} y={172} on={false} />
      <rect x={144} y={176} width={110} height={8} rx={4} fill={LINE} />
      <rect x={120} y={200} width={58} height={24} rx={12} fill={BLUE} />
      <T x={136} y={216} s={11} w={700} c={PAGE}>
        Save
      </T>
    </Settings>
  );
}

function Auto() {
  return (
    <Settings section="General">
      <T x={120} y={118} s={12} w={600}>
        Automatic recording
      </T>
      <Toggle x={310} y={106} on />
      <Radio x={128} y={136} on />
      <T x={150} y={147} s={11} w={600}>
        Record in the cloud
      </T>
      <Radio x={128} y={162} on={false} />
      <T x={150} y={173} s={11} c={MUTE}>
        Record to computer
      </T>
      <rect x={120} y={204} width={58} height={24} rx={12} fill={BLUE} />
      <T x={136} y={220} s={11} w={700} c={PAGE}>
        Save
      </T>
    </Settings>
  );
}

/** Karman's own Account page, in the portal's look. */
function Connect() {
  return (
    <g>
      <rect x={0} y={0} width={360} height={240} rx={14} fill="#eaf5ef" />
      <rect x={40} y={36} width={280} height={168} rx={16} fill="rgb(255 255 255 / 0.85)" />
      <text x={60} y={70} fontSize={17} fontWeight={700} fill={INK}>
        Zoom
      </text>
      <rect x={60} y={86} width={200} height={8} rx={4} fill={LINE} />
      <text x={60} y={134} fontSize={12} fontWeight={600} fill={INK}>
        Zoom connected to Karman
      </text>
      <rect x={60} y={152} width={130} height={36} rx={18} fill="#0a5a43" />
      <text x={81} y={175} fontSize={13} fontWeight={700} fill="#fffdf8">
        Connect Zoom
      </text>
    </g>
  );
}

/** A test meeting: two people, recording in the cloud, and the transcript arriving. */
function Test() {
  return (
    <g>
      <rect x={0} y={0} width={360} height={240} rx={14} fill="#1f2731" />
      <rect x={14} y={30} width={160} height={110} rx={10} fill="#2c3846" />
      <rect x={186} y={30} width={160} height={110} rx={10} fill="#2c3846" />
      <circle cx={94} cy={78} r={24} fill="#ffb37a" />
      <circle cx={266} cy={78} r={24} fill="#8fd3ff" />
      <rect x={14} y={10} width={96} height={16} rx={8} fill="#3a1f24" />
      <circle cx={25} cy={18} r={4} fill="#ff5a5f" />
      <text x={34} y={22} fontSize={9.5} fill="#ffd9da">
        Recording
      </text>
      <rect x={14} y={152} width={332} height={76} rx={10} fill={PAGE} />
      {[
        ["0:00:04", "You:", "Testing the transcript."],
        ["0:00:09", "You:", "One, two, three."],
      ].map(([at, who, said], i) => (
        <g key={at}>
          <text x={26} y={178 + i * 22} fontSize={10} fill={MUTE}>
            {at}
          </text>
          <text x={74} y={178 + i * 22} fontSize={11} fontWeight={700} fill={INK}>
            {who}
          </text>
          <text x={104} y={178 + i * 22} fontSize={11} fill={INK}>
            {said}
          </text>
        </g>
      ))}
    </g>
  );
}

const SPOT: Record<SetupKey, Box> = {
  plan: { x: 122, y: 34, w: 116, h: 172 },
  cloud: { x: 112, y: 98, w: 240, h: 32 },
  transcript: { x: 112, y: 98, w: 240, h: 32 },
  auto: { x: 112, y: 98, w: 240, h: 88 },
  connected: { x: 54, y: 146, w: 142, h: 48 },
  test: { x: 8, y: 146, w: 344, h: 88 },
};

const DRAW: Record<SetupKey, () => ReactElement> = {
  plan: Plans,
  cloud: Cloud,
  transcript: Transcript,
  auto: Auto,
  connected: Connect,
  test: Test,
};

export function ZoomPicture({ step, alt }: { step: SetupKey; alt: string }) {
  const clip = `zoom-${useId().replace(/:/g, "")}`;
  const shot = ZOOM_SHOTS[step];
  if (shot)
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={t.zoomPicture} src={shot} alt={alt} />;
  const Draw = DRAW[step];
  return (
    <svg
      className={t.zoomPicture}
      viewBox="0 0 360 240"
      role="img"
      aria-label={alt}
      fontFamily="inherit"
    >
      <defs>
        <clipPath id={clip}>
          <rect width={360} height={240} rx={14} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <Draw />
        <Spot {...SPOT[step]} />
      </g>
    </svg>
  );
}
