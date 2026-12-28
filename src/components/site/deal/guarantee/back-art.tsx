// The three small pictures beside what comes back on the guarantee page: the tutors' instant noodles, the stool in
// the corner where they think about it, and a fresh month of Pro. Drawn in code; styles: guarantee.css (.gq-art).
import { useId } from "react";

/** A paper cup of noodles on the kitchen table at night, steaming, with chopsticks standing in it. */
export function NoodlesArt() {
  const id = useId().replace(/[^\w-]/g, "");
  return (
    <svg className="gq-art" data-art="noodles" viewBox="0 0 112 112" aria-hidden="true">
      <defs>
        <clipPath id={`${id}k`}>
          <rect x="6" y="6" width="100" height="100" rx="20" />
        </clipPath>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3f9088" />
          <stop offset="1" stopColor="#22605f" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" x2="1">
          <stop offset="0" stopColor="#e9dcc4" />
          <stop offset="0.32" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#d5c3a4" />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" x2="1">
          <stop offset="0" stopColor="#b8391f" />
          <stop offset="0.35" stopColor="#ea6038" />
          <stop offset="1" stopColor="#9c2c18" />
        </linearGradient>
        <linearGradient id={`${id}n`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe19a" />
          <stop offset="1" stopColor="#e3a43e" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}k)`}>
        <path d="M0 0h112v84H0z" fill={`url(#${id}w)`} />
        <path d="M66 14h34v36H66z" fill="#f3ead8" />
        <path d="M69 17h28v30H69z" fill="#1d2a5a" />
        <circle cx="88" cy="27" r="5" fill="#ffe9b0" />
        <path d="M69 47V38l8-5 9 7 5-3 6 4v6z" fill="#0f1a3e" />
        <path d="M83 17v30M69 32h28" stroke="#f3ead8" strokeWidth="2.200" />
        <path d="M0 84h112v28H0z" fill="#b97a42" />
        <path d="M0 84h112v4H0z" fill="#dca565" />
        <path d="M8 97q30-3 54 0t44-1" stroke="#8b5427" strokeWidth="1.200" fill="none" />
      </g>
      <g transform="translate(11 14) scale(.8)">
        <ellipse cx="56" cy="104" rx="33" ry="4.500" fill="#3d2410" opacity="0.4" />
        <g className="gq-steam" fill="none" stroke="#fff" strokeWidth="3.200" strokeLinecap="round">
          <path d="M42 34c-5-5 4-8 0-14s3-7 1-11" />
          <path d="M56 31c-5-5 5-9 0-15s4-8 1-12" />
          <path d="M70 34c-4-5 4-7 1-12s3-6 1-10" />
        </g>
        <g strokeLinecap="round">
          <path d="M64 50L92 12" stroke="#7c4a24" strokeWidth="4.200" />
          <path d="M70 51L101 18" stroke="#9c6233" strokeWidth="4.200" />
        </g>
        {/* the back of the rim, then the noodles heaped over it, then the cup's front */}
        <ellipse cx="56" cy="50" rx="33" ry="8.500" fill="#c9b48f" />
        <path
          d="M27 51c1-9 8-13 14-12 2-6 11-7 15-3 5-4 13-2 14 4 7-1 13 4 14 11-9 7-48 7-57 0z"
          fill={`url(#${id}n)`}
        />
        <g fill="none" stroke="#b8761f" strokeWidth="1.700" strokeLinecap="round" opacity="0.75">
          <path d="M32 49c2-6 9-7 12-3s8 3 9-1 8-6 12-2 7 5 13 3" />
          <path d="M38 43c3-4 8-3 10 0s8 2 10-1 8-2 10 1" />
          <path d="M44 53c2-4 7-4 10-1s9 2 12-2" />
        </g>
        <g>
          <circle cx="45" cy="46" r="4.400" fill="#fff6e6" />
          <path
            d="M43 46.200a2.200 2.200 0 1 1 2.200 2"
            fill="none"
            stroke="#ef7f9d"
            strokeWidth="1.500"
          />
          <path
            d="M66 41l5 2M69 47l4-3"
            stroke="#5f9f45"
            strokeWidth="2.600"
            strokeLinecap="round"
          />
        </g>
        <path d="M23 50c4 7 62 7 66 0l-8 50c-1 5-49 5-50 0z" fill={`url(#${id}c)`} />
        <path
          d="M26.200 70c9 5 50.600 5 59.600 0l-3.600 22c-7 4.500-45 4.500-52.400 0z"
          fill={`url(#${id}r)`}
        />
        <path
          d="M37 82q4.700-5 9.400 0t9.400 0 9.400 0 9.400 0"
          fill="none"
          stroke="#ffd98a"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M23 50c4 7 62 7 66 0" fill="none" stroke="#fff" strokeWidth="2.400" />
      </g>
    </svg>
  );
}

/** A wooden stool turned to the corner of a room, and a long thought over it. */
export function StoolArt() {
  const id = useId().replace(/[^\w-]/g, "");
  return (
    <svg className="gq-art" data-art="stool" viewBox="0 0 112 112" aria-hidden="true">
      <defs>
        <clipPath id={`${id}r`}>
          <rect x="6" y="6" width="100" height="100" rx="20" />
        </clipPath>
        <linearGradient id={`${id}l`} x1="0" x2="1">
          <stop offset="0" stopColor="#7f9ed6" />
          <stop offset="1" stopColor="#5c7cba" />
        </linearGradient>
        <linearGradient id={`${id}w`} x1="0" x2="1">
          <stop offset="0" stopColor="#4c6aa8" />
          <stop offset="1" stopColor="#6d8cc9" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d79a58" />
          <stop offset="1" stopColor="#8b5427" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}r)`}>
        <path d="M0 0h58v72L0 92z" fill={`url(#${id}l)`} />
        <path d="M58 0h54v92L58 72z" fill={`url(#${id}w)`} />
        <path d="M0 92l58-20 54 20v20H0z" fill="#c28a4e" />
        <path
          d="M0 98l58-21 54 21M20 112l38-33 36 33"
          stroke="#9a6732"
          strokeWidth="1.300"
          fill="none"
        />
        <path d="M0 88l58-20 54 20v5L58 73 0 93z" fill="#f3ead8" />
        <path d="M58 0v70" stroke="#39548c" strokeWidth="1.600" opacity="0.7" />
        <ellipse cx="59" cy="98" rx="23" ry="5" fill="#3d2410" opacity="0.35" />
      </g>
      <g strokeLinecap="round">
        <path d="M51 74l-4 21M68 74l4 21" stroke="#6d3f1c" strokeWidth="4" />
        <path d="M46 75l-7 25M73 75l7 25" stroke={`url(#${id}s)`} strokeWidth="5" />
        <path d="M43 88h33" stroke="#8b5427" strokeWidth="3.400" />
      </g>
      <ellipse cx="59.500" cy="75" rx="20" ry="6.500" fill="#8b5427" />
      <ellipse cx="59.500" cy="72" rx="20" ry="6.500" fill="#dda768" />
      <path
        d="M46 71.500q13-4 27 .5M50 74.500q10-2 20 0"
        stroke="#b77c3f"
        strokeWidth="1.200"
        fill="none"
      />
      <g className="gq-thought">
        <circle cx="62" cy="57" r="2.600" fill="#fffaf0" />
        <circle cx="66" cy="49" r="4" fill="#fffaf0" />
        <path
          d="M52 40a9 9 0 0 1-1-17 12 12 0 0 1 21-8 11 11 0 0 1 18 7 9.500 9.500 0 0 1-3 18.500z"
          fill="#fffaf0"
        />
        <g fill="#4a4358">
          <circle className="gq-dot" cx="61" cy="28" r="2.700" />
          <circle className="gq-dot" cx="70" cy="28" r="2.700" />
          <circle className="gq-dot" cx="79" cy="28" r="2.700" />
        </g>
      </g>
    </svg>
  );
}

/** A new month on the wall calendar, its first page still turning over. */
export function MonthArt() {
  const id = useId().replace(/[^\w-]/g, "");
  const day = (i: number) => ({ x: 22 + (i % 6) * 11.6, y: 47 + Math.floor(i / 6) * 10.4 });
  return (
    <svg className="gq-art" data-art="month" viewBox="0 0 112 112" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffdf7" />
          <stop offset="1" stopColor="#ecdfc8" />
        </linearGradient>
        <linearGradient id={`${id}h`} x1="0" x2="1">
          <stop offset="0" stopColor="#4f86ea" />
          <stop offset="1" stopColor="#2c58c4" />
        </linearGradient>
      </defs>
      <ellipse cx="56" cy="105" rx="40" ry="4" fill="#14122a" opacity="0.25" />
      <path d="M14 27h84v68a7 7 0 0 1-7 7H21a7 7 0 0 1-7-7z" fill="#d9c9ac" />
      <path d="M14 24h84v66a7 7 0 0 1-7 7H21a7 7 0 0 1-7-7z" fill={`url(#${id}p)`} />
      <path d="M21 14h70a7 7 0 0 1 7 7v17H14V21a7 7 0 0 1 7-7z" fill={`url(#${id}h)`} />
      <text x="56" y="32.500" textAnchor="middle" fill="#fffdf7" fontSize="15">
        Pro
      </text>
      {Array.from({ length: 30 }, (_, i) => (
        <rect
          key={i}
          {...day(i)}
          width="9.400"
          height="8.200"
          rx="2.400"
          className="gq-day"
          style={{ animationDelay: `${0.25 + i * 0.03}s` }}
          fill={["#7fd0a9", "#4db78d", "#2f9c73"][(i * 7) % 3]}
        />
      ))}
      <g stroke="#c9ccd8" strokeWidth="3.400" strokeLinecap="round">
        <path d="M34 9v11M78 9v11" />
      </g>
    </svg>
  );
}
