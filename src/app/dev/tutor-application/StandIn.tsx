// What the camera sees in the pictures and the films: a room at dusk, out of focus, with nobody in it. No face is made up
// or borrowed. In the page itself the applicant's own camera takes its place.
import s from "./page.module.css";

export default function StandIn() {
  return (
    <svg
      className={s.standIn}
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="si-wall" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor="#4a4468" />
          <stop offset="0.55" stopColor="#3a3150" />
          <stop offset="1" stopColor="#5b4246" />
        </linearGradient>
        <linearGradient id="si-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a5aa0" />
          <stop offset="0.7" stopColor="#c98aa2" />
          <stop offset="1" stopColor="#f0b48a" />
        </linearGradient>
        <radialGradient id="si-lamp">
          <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#f4a968" stopOpacity="0.45" />
          <stop offset="1" stopColor="#f4a968" stopOpacity="0" />
        </radialGradient>
        <filter id="si-soft" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>
      <rect width="320" height="180" fill="url(#si-wall)" />
      <g filter="url(#si-soft)">
        {/* the window, its frame and the hills outside it */}
        <rect x="26" y="18" width="92" height="104" fill="#241e38" />
        <rect x="31" y="23" width="82" height="94" fill="url(#si-sky)" />
        <path d="M31 96l16-14 14 9 18-22 18 17 16-9v40H31Z" fill="#4b4170" />
        <path d="M72 23v94M31 66h82" stroke="#241e38" strokeWidth="4" />
        <path d="M20 12c8 40 6 84-2 122h-18V12ZM124 12c-6 42-4 84 4 122h12V12Z" fill="#6c5a80" />
        {/* the shelf: books of different heights, a plant hanging over the end */}
        <path d="M186 74h112v5H186Z" fill="#231a2c" />
        <path d="M192 44h8v30h-8ZM202 38h7v36h-7ZM211 48h9v26h-9ZM222 41h6v33h-6Z" fill="#8a5f6c" />
        <path d="M230 46h10v28h-10ZM242 40h7v34h-7Z" fill="#4f6b8c" />
        <path d="M252 50l7-2 5 26h-8Z" fill="#b98a5e" />
        <path d="M276 60h18l-3 14h-12Z" fill="#c98d6e" />
        <path
          d="M285 60c-8-14-4-24 0-28 4 5 8 15 0 28ZM284 60c-14-4-18-14-18-20 8 1 17 9 18 20ZM286 60c14-3 18-12 19-19-9 1-18 8-19 19Z"
          fill="#4f7a62"
        />
        {/* the back of an empty chair at the desk */}
        <path d="M136 178c-4-34 0-62 8-70 6-6 34-6 40 0 8 8 12 36 8 70Z" fill="#2a2138" />
        <path d="M146 168c-2-24 0-44 5-50 5-4 23-4 28 0 5 6 7 26 5 50Z" fill="#41345a" />
        <path d="M0 164h320v16H0Z" fill="#1f1728" />
        <circle cx="262" cy="118" r="76" fill="url(#si-lamp)" />
        <path d="M248 104h28l8 24h-44Z" fill="#ffe2b4" />
        <path d="M260 128h4v34h-4ZM248 162h28v4h-28Z" fill="#33253a" />
      </g>
    </svg>
  );
}
