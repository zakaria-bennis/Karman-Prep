"use client";
// The SAT math reference facts, written and drawn by Karman (spec: Reference).
import type { ReactNode } from "react";
import MathText from "../MathText";
import styles from "./reference.module.css";

const S = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinejoin: "round" as const,
};
const L = { fontSize: 11, fill: "currentColor", fontStyle: "italic" as const };
/** An angle's size, small enough to sit beside its arc without touching a side. */
const A = { fontSize: 6, fill: "currentColor" };

const FIGURES: { name: string; formula: string; svg: ReactNode }[] = [
  {
    name: "Circle",
    formula: "$A = \\pi r^2$, $C = 2\\pi r$",
    svg: (
      <>
        <circle cx="50" cy="40" r="28" {...S} />
        <path d="M50 40h28" {...S} />
        <text x="62" y="36" {...L}>
          r
        </text>
      </>
    ),
  },
  {
    name: "Rectangle",
    formula: "$A = \\ell w$",
    svg: (
      <>
        <rect x="18" y="20" width="64" height="40" {...S} />
        <text x="46" y="74" {...L}>
          ℓ
        </text>
        <text x="86" y="44" {...L}>
          w
        </text>
      </>
    ),
  },
  {
    name: "Triangle",
    formula: "$A = \\frac{1}{2} b h$",
    svg: (
      <>
        <path d="M14 64 L86 64 L58 14 Z" {...S} />
        <path d="M58 14 V64" {...S} strokeDasharray="3 3" />
        {/* the height meets the base at a right angle */}
        <path d="M58 58 H64 V64" {...S} strokeWidth={1.1} />
        <text x="46" y="76" {...L}>
          b
        </text>
        <text x="48" y="46" {...L}>
          h
        </text>
      </>
    ),
  },
  {
    name: "Right triangle",
    formula: "$c^2 = a^2 + b^2$",
    svg: (
      <>
        <path d="M18 64 L82 64 L82 18 Z" {...S} />
        <path d="M75 64 V57 H82" {...S} strokeWidth={1.1} />
        <text x="42" y="36" {...L}>
          c
        </text>
        <text x="87" y="44" {...L}>
          a
        </text>
        <text x="48" y="76" {...L}>
          b
        </text>
      </>
    ),
  },
  {
    name: "Special right triangles",
    formula: "$x,\\ x\\sqrt{3},\\ 2x$ and $s,\\ s,\\ s\\sqrt{2}$",
    svg: (
      <>
        {/* 30-60-90: an arc inside each acute angle, drawn about its corner; a square at the
            right angle; each size inside the triangle beside its arc */}
        <g transform="translate(-3.3 -52) scale(1.33)">
          <path d="M4 66 L46 66 L46 42 Z" {...S} strokeWidth={1.2} />
          <path d="M40 66 V60 H46" {...S} strokeWidth={0.9} />
          <path d="M17 66 A13 13 0 0 0 15.300 59.550" {...S} strokeWidth={0.9} />
          <path d="M46 49 A7 7 0 0 1 39.900 45.500" {...S} strokeWidth={0.9} />
          <text x="18.600" y="64.300" {...A}>
            30°
          </text>
          <text x="32.800" y="57" {...A}>
            60°
          </text>
        </g>
        {/* 45-45-90 */}
        <g transform="translate(-12.2 -1.2) scale(1.2)">
          <path d="M56 66 L92 66 L92 30 Z" {...S} strokeWidth={1.3} />
          <path d="M86 66 V60 H92" {...S} strokeWidth={0.9} />
          <path d="M67 66 A11 11 0 0 0 63.800 58.200" {...S} strokeWidth={0.9} />
          <path d="M92 39 A9 9 0 0 1 85.600 36.400" {...S} strokeWidth={0.9} />
          <text x="68.500" y="64.300" {...A}>
            45°
          </text>
          <text x="79.600" y="49.500" {...A}>
            45°
          </text>
        </g>
      </>
    ),
  },
  {
    name: "Rectangular solid",
    formula: "$V = \\ell w h$",
    svg: (
      <>
        <path d="M16 30 H66 V66 H16 Z M16 30 L32 16 H82 L66 30 M82 16 V52 L66 66" {...S} />
        <text x="38" y="76" {...L}>
          ℓ
        </text>
        <text x="78" y="68" {...L}>
          w
        </text>
        <text x="6" y="50" {...L}>
          h
        </text>
      </>
    ),
  },
  {
    name: "Cylinder",
    formula: "$V = \\pi r^2 h$",
    svg: (
      <>
        <ellipse cx="50" cy="18" rx="26" ry="8" {...S} />
        <path d="M24 18 V62 M76 18 V62" {...S} />
        <path d="M24 62 A26 8 0 0 0 76 62" {...S} />
        <text x="80" y="44" {...L}>
          h
        </text>
        <path d="M50 18 H76" {...S} />
        <text x="60" y="8" {...L}>
          r
        </text>
      </>
    ),
  },
  {
    name: "Sphere",
    formula: "$V = \\frac{4}{3}\\pi r^3$",
    svg: (
      <>
        <circle cx="50" cy="40" r="28" {...S} />
        <ellipse cx="50" cy="40" rx="28" ry="8" {...S} strokeDasharray="3 3" />
        <path d="M50 40 H78" {...S} />
        <text x="60" y="29" {...L}>
          r
        </text>
      </>
    ),
  },
  {
    name: "Cone",
    formula: "$V = \\frac{1}{3}\\pi r^2 h$",
    svg: (
      <>
        <path d="M50 10 L24 62 M50 10 L76 62" {...S} />
        <ellipse cx="50" cy="62" rx="26" ry="7" {...S} />
        <path d="M50 10 V62" {...S} strokeDasharray="3 3" />
        <text x="53" y="42" {...L}>
          h
        </text>
        <path d="M50 62 H76" {...S} />
        <text x="60" y="78" {...L}>
          r
        </text>
      </>
    ),
  },
  {
    name: "Pyramid",
    formula: "$V = \\frac{1}{3} \\ell w h$",
    svg: (
      <>
        <path d="M52 10 L20 60 L66 66 L84 50 Z M52 10 L66 66" {...S} />
        <path d="M52 10 V55" {...S} strokeDasharray="3 3" />
        <text x="43" y="44" {...L}>
          h
        </text>
        <text x="38" y="76" {...L}>
          ℓ
        </text>
        <text x="79" y="68" {...L}>
          w
        </text>
      </>
    ),
  },
];

const FACTS = [
  "The number of degrees of arc in a circle is $360$.",
  "The number of radians of arc in a circle is $2\\pi$.",
  "The sum of the measures in degrees of the angles of a triangle is $180$.",
];

export function ReferenceSheet() {
  return (
    <div className={styles.sheet}>
      <ul className={styles.grid}>
        {FIGURES.map((f) => (
          <li key={f.name} className={styles.card}>
            <svg viewBox="0 0 100 80" className={styles.figure} role="img" aria-label={f.name}>
              {f.svg}
            </svg>
            <span className={styles.name}>{f.name}</span>
            <MathText text={f.formula} />
          </li>
        ))}
      </ul>
      {FACTS.map((fact) => (
        <p key={fact} className={styles.fact}>
          <MathText text={fact} />
        </p>
      ))}
    </div>
  );
}
