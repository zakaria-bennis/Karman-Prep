// The one drawing of Karman's face. Fox.tsx shows it at rest; Karman.tsx acts with it, which needs the parts a resting
// face never shows (lids, an open mouth, a drop of sweat). The `m-` names are what the older animations hold on to: an
// ear, the lids, the smiling eyes, the brows, the cheeks and the mouth.
import type { ReactNode, SVGProps } from "react";
import type { Worn } from "../animals/kinds";
import { BROW, INK, RESTING, type Parts } from "./face";

type P = SVGProps<SVGPathElement> & SVGProps<SVGEllipseElement> & SVGProps<SVGCircleElement>;
const EARS = [0, 1] as const;
const line = { fill: "none", stroke: INK, strokeLinecap: "round" } as const;

export function FaceArt({
  id,
  parts = RESTING,
  hat,
  children,
}: {
  /** Given when he acts: names his own clips on a page that may show him twice. */
  id?: string;
  parts?: Parts;
  /** A hat made for his head (hat.ts), and the name of the clip it asks for. */
  hat?: { id: string; worn: Worn };
  /** What he wears, drawn on his resting face's grid. */
  children?: ReactNode;
}) {
  // every part carries its name for Karman.tsx to find; a face that never acts needs none
  const at = (name: string) =>
    ({ ...parts[name], ...(id ? { "data-part": name } : null) }) as P & Record<string, unknown>;
  // a hair of its own color round each plane, so no seam shows where two meet
  const plane = (name: string) =>
    ({ ...at(name), strokeWidth: 0.35, strokeLinejoin: "round" }) as const;
  const clip = (name: string) => (id ? `url(#${id}${name})` : undefined);
  const worn = (where: keyof Worn) =>
    hat && <g data-hat={where} dangerouslySetInnerHTML={{ __html: hat.worn[where] }} />;
  return (
    <g {...at("head")}>
      {hat && (
        <clipPath id={`${hat.id}skull`}>
          <path d={String(parts.rim.d)} />
        </clipPath>
      )}
      {worn("behind")}
      {id && (
        <defs>
          {EARS.map((i) => (
            <clipPath key={i} id={`${id}lids${i}`}>
              <path {...at(`lids${i}`)} />
            </clipPath>
          ))}
          <clipPath id={`${id}rim`}>
            <path {...at("rim")} />
          </clipPath>
          <clipPath id={`${id}jaw`}>
            <path {...at("jaw")} />
          </clipPath>
        </defs>
      )}
      {EARS.map((i) => (
        <g className="m-ear" key={i}>
          <path
            {...at(`ear${i}`)}
            fill="#E89A2C"
            stroke="#E89A2C"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            {...at(`tip${i}`)}
            fill="#2A2A2A"
            stroke="#2A2A2A"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            {...at(`inner${i}`)}
            fill="#FFF0DA"
            stroke="#FFF0DA"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      ))}
      <path {...plane("sideL")} />
      <path {...plane("sideR")} />
      <path {...plane("top")} />
      <path {...plane("cheekL")} />
      <path {...plane("cheekR")} />
      {hat && <g clipPath={`url(#${hat.id}skull)`}>{worn("shade")}</g>}
      <g className="m-face">
        <path {...plane("muzzle")} />
        <path {...at("light")} stroke="#fff" strokeWidth="0.5" opacity="0.28" />
        <g clipPath={clip("rim")}>
          {EARS.map((i) => (
            <ellipse className="m-blush" key={i} fill="#F28B7E" {...at(`blush${i}`)} />
          ))}
        </g>
        <g className="m-eyes">
          <g className="m-eN">
            <g className="m-lid">
              {EARS.map((i) => (
                <g key={i} {...(id ? at(`open${i}`) : null)} clipPath={clip(`lids${i}`)}>
                  <ellipse fill={INK} {...at(`ball${i}`)} />
                  <ellipse fill="#7A4A22" opacity="0.75" {...at(`glow${i}`)} />
                  <circle fill="#fff" {...at(`spark${i}`)} />
                  <circle fill="#fff" opacity="0.9" {...at(`glint${i}`)} />
                </g>
              ))}
            </g>
          </g>
          {id ? (
            EARS.map((i) => (
              <g key={i}>
                <path {...line} strokeWidth="2.4" {...at(`lid${i}`)} />
                <path {...line} strokeWidth="3" strokeLinejoin="round" {...at(`shut${i}`)} />
                <path {...line} stroke={BROW} strokeWidth="2" {...at(`brow${i}`)} />
              </g>
            ))
          ) : (
            <>
              <path
                className="m-eH"
                {...line}
                strokeWidth="3"
                opacity="0"
                d={`${RESTING.shut0.d}${RESTING.shut1.d}`}
              />
              <path
                className="m-bS"
                {...line}
                stroke={BROW}
                strokeWidth="2"
                opacity="0"
                d="M-17.700 -40.300Q-14 -43.100 -10.300 -43.500M17.700 -40.300Q14 -43.100 10.300 -43.500"
              />
              <path
                className="m-bD"
                {...line}
                stroke={BROW}
                strokeWidth="2"
                opacity="0"
                d="M-17.700 -41.800Q-14 -41.300 -10.300 -38.300M17.700 -41.800Q14 -41.300 10.300 -38.300"
              />
            </>
          )}
        </g>
        <path fill={INK} {...at("nose")} />
        {id && (
          <>
            <path fill="#54201C" {...at("hole")} />
            <g clipPath={clip("jaw")}>
              <ellipse fill="#F28B7E" {...at("tongue")} />
            </g>
          </>
        )}
        <path className="m-mouth" {...line} strokeWidth="1.9" {...at("mouth")} />
      </g>
      {id && <path fill="#7CC4F0" {...at("sweat")} />}
      {worn("front")}
      {children && <g {...at("wear")}>{children}</g>}
    </g>
  );
}
