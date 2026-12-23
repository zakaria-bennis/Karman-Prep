// A skill's level, as a gem in a hexagon (founder, 2026-12-20: simpler than the fox's tails, easy to
// read at a glance). The hexagon's sides light up clockwise from the top: none for Not started, two
// for Learning, four for Understanding, all six for Proficient. Inside sits a cut stone, lit from
// the upper left, that deepens with each level, and a soft aura behind grows with it. The
// outline is one joined line with sharp corners. Its three blues are in src/app/level-colors.css.
//
// When `level` changes the sides, the color, the stone and the aura all move to the new level by
// themselves (levelGem.module.css), which is the whole of the level-up moment's change.
import { LEVELS } from "./skills72";
import g from "./levelGem.module.css";

const C = 50;
/** A corner of a hexagon of radius r, corner 0 at the top, going clockwise. */
function corner(r: number, i: number): [number, number] {
  const a = ((-90 + 60 * i) * Math.PI) / 180;
  return [+(C + r * Math.cos(a)).toFixed(2), +(C + r * Math.sin(a)).toFixed(2)];
}
const SIX = [0, 1, 2, 3, 4, 5];
const hexagon = (r: number) => SIX.map((i) => corner(r, i).join(",")).join(" ");

/** The outline, the stone's edge and its flat top. */
const RING = hexagon(40);
const STONE = 32;
const TABLE = 17;
/** The six faces round the flat top, from the upper right going clockwise, and how much light or
 *  shade each one takes with the light in the upper left. */
const FACES = SIX.map((i) =>
  [corner(STONE, i), corner(STONE, i + 1), corner(TABLE, i + 1), corner(TABLE, i)]
    .map((p) => p.join(","))
    .join(" ")
);
const LIGHT = [0.34, 0, 0, 0, 0.22, 0.6];
const SHADE = [0, 0.12, 0.34, 0.2, 0, 0];
/** The bright band across the flat top, where the light passes through, and the dim corner. */
const BAND = [5, 0, 2, 3].map((i) => corner(TABLE, i).join(",")).join(" ");
const DIM = [3, 4, 5].map((i) => corner(TABLE, i).join(",")).join(" ");

export function LevelGem({
  level,
  size = 44,
  label = false,
}: {
  /** 0 Not started, 1 Learning, 2 Understanding, 3 Proficient. */
  level: number;
  size?: number;
  /** Say the level's name to a screen reader. Leave off where the name is written beside it. */
  label?: boolean;
}) {
  const at = Math.max(0, Math.min(3, Math.round(level)));
  return (
    <span
      className={g.gem}
      data-level={at}
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label ? LEVELS[at] : undefined}
      title={label ? LEVELS[at] : undefined}
      aria-hidden={label ? undefined : true}
    >
      <i className={g.aura} />
      <svg viewBox="0 0 100 100" className={g.layer}>
        <polygon className={g.off} points={RING} />
        <g className={g.stone}>
          <polygon className={g.body} points={hexagon(STONE)} />
          {SIX.map((i) =>
            LIGHT[i] ? (
              <polygon key={i} points={FACES[i]} fill="#fff" opacity={LIGHT[i]} />
            ) : (
              <polygon key={i} points={FACES[i]} fill="#1a1030" opacity={SHADE[i]} />
            )
          )}
          <polygon points={hexagon(TABLE)} fill="#fff" opacity={0.2} />
          <polygon points={BAND} fill="#fff" opacity={0.32} />
          <polygon points={DIM} fill="#1a1030" opacity={0.14} />
          {SIX.map((i) => {
            const [x1, y1] = corner(STONE, i);
            const [x2, y2] = corner(TABLE, i);
            return <line key={i} className={g.edge} x1={x1} y1={y1} x2={x2} y2={y2} />;
          })}
          <polygon className={g.edge} points={hexagon(TABLE)} />
        </g>
      </svg>
      {/* the lit sides: the same outline, shown clockwise from the top as far as the level goes */}
      <svg viewBox="0 0 100 100" className={`${g.layer} ${g.lit}`}>
        <polygon className={g.on} points={RING} />
      </svg>
    </span>
  );
}
