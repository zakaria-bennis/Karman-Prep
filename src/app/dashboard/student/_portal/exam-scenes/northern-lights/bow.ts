// A rainbow's own colors, worked out as sunlight in raindrops makes them, so that it is as thin, as soft and as
// mixed as a real one: every color of light leaves the drop at its own angle, spread by the sun's width and by
// drops of many sizes, and all of them land over each other.

/** The angles the strip covers, in degrees from the point opposite the sun: the bow at 42, the faint second at 52. */
export const BOW = { from: 34, to: 56, steps: 512 } as const;

/** How the eye takes one wavelength in nanometers (Wyman, Sloan and Shirley's fit), as linear screen colors. */
function seen(nm: number): [number, number, number] {
  const g = (x: number, mid: number, a: number, b: number) =>
    Math.exp(-0.5 * ((x - mid) * (x < mid ? a : b)) ** 2);
  const x =
    0.362 * g(nm, 442, 0.0624, 0.0374) +
    1.056 * g(nm, 599.8, 0.0264, 0.0323) -
    0.065 * g(nm, 501.1, 0.049, 0.0382);
  const y = 0.821 * g(nm, 568.8, 0.0213, 0.0247) + 0.286 * g(nm, 530.9, 0.0613, 0.0322);
  const z = 1.217 * g(nm, 437, 0.0845, 0.0278) + 0.681 * g(nm, 459, 0.0385, 0.0725);
  return [
    3.2406 * x - 1.5372 * y - 0.4986 * z,
    -0.9689 * x + 1.8758 * y + 0.0415 * z,
    0.0557 * x - 0.204 * y + 1.057 * z,
  ];
}

/** Water's refraction by wavelength (Cauchy's formula, 20 degrees). */
const refraction = (nm: number) => 1.3247 + 3046 / (nm * nm);

/** Where a color stands after `turns` reflections in the drop, in degrees from the point opposite the sun. */
export function bowAngle(nm: number, turns: 1 | 2): number {
  const n = refraction(nm);
  const into = Math.acos(Math.sqrt((n * n - 1) / (turns * (turns + 2))));
  const within = Math.asin(Math.sin(into) / n);
  const bent = turns * Math.PI + 2 * into - 2 * (turns + 1) * within;
  return Math.abs(180 - (bent * 180) / Math.PI) % 360;
}

/** The strip of colors, three numbers for each step of the angle. */
export function bowColors(): Float32Array {
  const { from, to, steps } = BOW;
  const out = new Float32Array(steps * 3);
  let most = 0;
  for (let i = 0; i < steps; i++) {
    const angle = from + ((to - from) * i) / (steps - 1);
    const c = [0, 0, 0];
    for (let nm = 390; nm <= 700; nm += 5) {
      const color = seen(nm);
      // inside the first bow a softer shine goes on, with the faint extra bows of even drops in it
      const off = bowAngle(nm, 1) - angle;
      const ripple = 0.1 * Math.cos(off * 7.5) * Math.exp(-off / 1.1);
      const first =
        off > 0
          ? Math.exp(-((off / 0.36) ** 2)) +
            0.12 * (1 - Math.exp(-off * 3)) * Math.exp(-off / 3.2) +
            ripple * (1 - Math.exp(-off * 2))
          : Math.exp(-((off / 0.27) ** 2));
      const past = angle - bowAngle(nm, 2);
      const second =
        0.4 *
        (past > 0
          ? Math.exp(-((past / 0.62) ** 2)) + 0.05 * Math.exp(-past / 2)
          : Math.exp(-((past / 0.42) ** 2)));
      for (let k = 0; k < 3; k++) c[k] += color[k] * (first + second);
    }
    // a color no screen can show is brought in with a little white
    const under = Math.min(0, c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) {
      out[i * 3 + k] = c[k] - under;
      most = Math.max(most, out[i * 3 + k]);
    }
  }
  return out.map((v) => v / most);
}
