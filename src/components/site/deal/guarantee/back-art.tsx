// The three small pictures beside what comes back on the guarantee page: the small coffee we order, the coffee we make
// at home, and a fresh month of Pro. Line drawings in the page's own ink with a wash of its blue, so they sit as
// quietly as the words beside them, day and night. Styles: guarantee.css (.gq-art).

const Steam = ({ d }: { d: string }) => <path className="gq-steam" d={d} />;

/** The small paper cup, beside the outline of the large one we did not order. */
export function SmallCoffeeArt() {
  return (
    <svg className="gq-art" viewBox="0 0 112 112" aria-hidden="true">
      <g className="gq-ghost">
        <path d="M60 30l5 66a4 4 0 0 0 4 4h24a4 4 0 0 0 4-4l5-66" />
        <path d="M57 23h48v7H57zM61 23l3-8h34l3 8" />
      </g>
      <Steam d="M31 41c-4-4 3-6 0-11M42 41c-4-4 3-6 0-11" />
      <path className="gq-wash" d="M19 58l4 38a4 4 0 0 0 4 4h19a4 4 0 0 0 4-4l4-38z" />
      <path className="gq-tint" d="M20.700 70h31.600l-1.700 17H22.400z" />
      <path d="M19 58l4 38a4 4 0 0 0 4 4h19a4 4 0 0 0 4-4l4-38M20.700 70h31.600M22.400 87h28.200" />
      <path className="gq-wash" d="M16.500 51h40v7h-40z" />
      <path d="M16.500 51h40v7h-40zM20 51l2.500-5h28l2.500 5" />
      <path d="M12 100h88" />
    </svg>
  );
}

/** The pot on our own stove, and the mug it fills. */
export function HomeCoffeeArt() {
  return (
    <svg className="gq-art" viewBox="0 0 112 112" aria-hidden="true">
      <Steam d="M80 60c-4-4 3-6 0-11M90 60c-4-4 3-6 0-11" />
      {/* the pot: a boiler below, its waist, the jug above with its spout, lid, knob and handle */}
      <path className="gq-tint" d="M25 68h29l6 28a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4z" />
      <path className="gq-wash" d="M22 33h36l-5 29H26z" />
      <path d="M25 68h29l6 28a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4z" />
      <path d="M24 62h31v6H24z" />
      <path d="M26 62l-5-29-6-6h8l35 6-5 29z" />
      <path d="M22 33c4-8 32-8 36 0zM40 27v-4M36.500 20.500h7" />
      <path d="M57 38h11a3 3 0 0 1 3 3.500L67.500 58" />
      <path d="M33 68l-3 32M46 68l3 32M34 38l3 24M46 38l-3 24" className="gq-faint" />
      {/* the mug */}
      <path className="gq-wash" d="M71 70h28v25a5 5 0 0 1-5 5H76a5 5 0 0 1-5-5z" />
      <path className="gq-tint" d="M71 78h28v8H71z" />
      <path d="M71 70h28v25a5 5 0 0 1-5 5H76a5 5 0 0 1-5-5zM71 78h28M71 86h28" />
      <path d="M99 76h3a6 6 0 0 1 0 14h-3" />
      <path d="M10 100h98" />
    </svg>
  );
}

/** A new month on the wall calendar. */
export function MonthArt() {
  const day = (i: number) => ({ x: 23 + (i % 6) * 11.4, y: 47 + Math.floor(i / 6) * 10 });
  return (
    <svg className="gq-art" viewBox="0 0 112 112" aria-hidden="true">
      <path
        className="gq-wash"
        d="M22 16h68a7 7 0 0 1 7 7v69a7 7 0 0 1-7 7H22a7 7 0 0 1-7-7V23a7 7 0 0 1 7-7z"
      />
      <path className="gq-tint" d="M22 16h68a7 7 0 0 1 7 7v16H15V23a7 7 0 0 1 7-7z" />
      <path d="M22 16h68a7 7 0 0 1 7 7v69a7 7 0 0 1-7 7H22a7 7 0 0 1-7-7V23a7 7 0 0 1 7-7zM15 39h82M35 10v12M77 10v12" />
      {Array.from({ length: 30 }, (_, i) => (
        <rect
          key={i}
          {...day(i)}
          width="8.600"
          height="7.200"
          rx="2.200"
          className="gq-day"
          style={{ animationDelay: `${0.25 + i * 0.03}s` }}
        />
      ))}
      <text x="56" y="34.500" textAnchor="middle" fontSize="14">
        Pro
      </text>
    </svg>
  );
}
