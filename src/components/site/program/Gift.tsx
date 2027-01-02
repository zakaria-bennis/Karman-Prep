"use client";

// The gift for reserving now (founder, 2026-12-27: "it just needs to look more like a gift box"): an orange box
// tied with a ribbon. When it comes on screen it gives a shake, the lid lifts, and what is inside looks out: Pro
// and the prep plan. It stays open, so the words beside it are always true. Styles: program-page.css.
import { useEffect, useRef, useState } from "react";

export default function Gift({
  pro,
  plan,
  children,
}: {
  pro: string;
  plan: string;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (all) => all.some((e) => e.isIntersecting) && setOpen(true),
      {
        threshold: 0.7,
      }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div className="pgm-gift" ref={box} data-open={open || undefined}>
      <svg viewBox="0 0 150 140" aria-hidden="true">
        <defs>
          <linearGradient id="gf-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f58a3c" />
            <stop offset="1" stopColor="#dd6420" />
          </linearGradient>
          <linearGradient id="gf-lid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffa45c" />
            <stop offset="1" stopColor="#ee7a2d" />
          </linearGradient>
          <linearGradient id="gf-rib" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#f3dfb8" />
            <stop offset=".45" stopColor="#fff6e0" />
            <stop offset="1" stopColor="#e6c993" />
          </linearGradient>
        </defs>
        <ellipse cx="76" cy="133" rx="56" ry="5" fill="#0d0c1c" opacity=".35" />
        <g className="pgm-box">
          {/* the back wall and the dark inside, seen once the lid is up */}
          <path d="M26 70l10-9h80l10 9v10H26z" fill="#a8460f" />
          <path d="M31 70l8-6h74l8 6z" fill="#5e2508" />
          <g className="pgm-in pgm-in-plan">
            <path d="M79 34l34 6-7 42-34-6z" fill="#fdf8ec" />
            <path
              d="M84 43l22 4M82.500 51l22 4M81 59l15 2.700"
              stroke="#b9b2c0"
              strokeWidth="2.400"
              strokeLinecap="round"
            />
            <path d="M79 34l34 6-1.300 7.500-34-6z" fill="#6fb08d" />
            <text x="96.500" y="44.500" transform="rotate(10 96.500 44.500)">
              {plan}
            </text>
          </g>
          <g className="pgm-in pgm-in-pro">
            <path d="M36 37l40-7 6 48-38 7z" fill="#3a63cf" />
            <path d="M36 37l40-7 1.300 9-40 7z" fill="#5a83ea" />
            <text className="pgm-pro" x="59" y="62" transform="rotate(-9 59 62)">
              {pro}
            </text>
          </g>
          {/* the front of the box, its ribbon, and the folds of the paper */}
          <path d="M24 74h104v54a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4z" fill="url(#gf-front)" />
          <path d="M108 74h20v54a4 4 0 0 1-4 4h-16z" fill="#b94f14" opacity=".38" />
          <path d="M24 74h104v7H24z" fill="#9c410d" opacity=".34" />
          <path d="M66 74h20v58H66z" fill="url(#gf-rib)" />
          <path d="M66 81h20v-7H66z" fill="#a9793a" opacity=".34" />
          <g className="pgm-lid">
            <path
              d="M18 58a4 4 0 0 1 4-4h108a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z"
              fill="url(#gf-lid)"
            />
            <path d="M22 54h108a4 4 0 0 1 4 4v1.500H18V58a4 4 0 0 1 4-4z" fill="#ffc48d" />
            <path d="M66 54h20v22H66z" fill="url(#gf-rib)" />
            {/* the bow: two tails, two loops and the knot */}
            <path d="M71 50c-10 3-18 11-20 20l7-2 4 6c1-9 6-16 14-21z" fill="#e2c48c" />
            <path d="M81 50c10 3 18 11 20 20l-7-2-4 6c-1-9-6-16-14-21z" fill="#d8b87c" />
            <path
              d="M75 49C63 51 43 50 40 40c-3-11 11-16 20-10 8 5 13 12 15 19z"
              fill="url(#gf-rib)"
            />
            <path d="M77 49c12 2 32 1 35-9 3-11-11-16-20-10-8 5-13 12-15 19z" fill="#f6e4bf" />
            <path d="M71 47c-6-2-20-3-23-8-1-5 5-6 10-3 6 3 10 7 13 11z" fill="#b98f4d" />
            <path d="M81 47c6-2 20-3 23-8 1-5-5-6-10-3-6 3-10 7-13 11z" fill="#b08544" />
            <rect x="69" y="42" width="14" height="13" rx="5" fill="#fff3d6" />
            <path d="M73 43v11M79 43v11" stroke="#d3b176" strokeWidth="1.400" />
          </g>
        </g>
      </svg>
      <p>{children}</p>
    </div>
  );
}
