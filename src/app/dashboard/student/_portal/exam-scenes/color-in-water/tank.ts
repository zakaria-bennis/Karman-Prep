// A tank of still, clear water, seen as a photographer of ink sees it: close up, with a soft light behind. A week
// before the exam one drop of one color hangs in it; more colors come down beside it, near and far, until on exam day
// they stand there like the pillars of a cathedral. By day the ink takes light away from a bright ground; at night
// it shines in dark water with the light behind it.
import { NOISE, type OpenScene } from "../stage";
import { inks, type Pour } from "./ink";

/** The dyes, in the order of the list each half gives: rose, turquoise, amber, violet, coral. */
const [ROSE, TEAL, AMBER, VIOLET, CORAL] = [0, 1, 2, 3, 4];

const pour = (
  at: readonly [number, number],
  size: number,
  kind: 0 | 1,
  dye: number,
  from: number,
  begins: number,
  far = 0,
  strong = 1
): Pour => ({ at, size, kind, dye, from, every: 46 + 5 * ((begins * 7) % 1), begins, far, strong });

// the colors go over into each other along the card, warm to cool, so that where two meet they mix cleanly
const POURS = {
  wide: [
    pour([5.05, 0.42], 1.72, 0, ROSE, -1, 0.99),
    pour([6.1, 0.55], 1.7, 1, VIOLET, 0.02, 0.05, 0.25, 0.9),
    pour([4.05, 0.42], 2.0, 1, CORAL, 0.17, 0.11),
    pour([7.05, 0.45], 2.3, 1, TEAL, 0.31, 0.98),
    pour([3.15, 0.5], 1.9, 1, AMBER, 0.45, 0.02, 0.1),
    pour([5.6, 0.25], 3.4, 1, VIOLET, 0.46, 0.13, 0.55, 0.75),
    pour([6.55, 0.35], 2.5, 0, VIOLET, 0.6, 0.12, 0.1, 0.8),
    pour([4.5, 0.2], 3.6, 1, ROSE, 0.74, 0.08, 0.6, 0.65),
    pour([8.0, 0.4], 2.7, 1, TEAL, 0.75, 0.1, 0.4, 0.8),
    pour([3.6, 0.3], 3.2, 0, AMBER, 0.88, 0.12, 0.7, 0.6),
  ],
  narrow: [
    pour([1.74, 0.44], 1.45, 0, ROSE, -1, 0.99),
    pour([2.6, 0.8], 1.5, 1, VIOLET, 0.02, 0.05, 0.25, 0.9),
    pour([1.35, 0.3], 1.5, 1, CORAL, 0.17, 0.12, 0.05, 0.9),
    pour([3.05, 0.35], 1.9, 1, TEAL, 0.31, 0.98),
    pour([2.15, 0.3], 2.3, 1, VIOLET, 0.46, 0.13, 0.35, 0.8),
    pour([3.25, 0.8], 2.0, 0, TEAL, 0.6, 0.12, 0.3, 0.7),
    pour([1.6, 0.25], 2.5, 1, ROSE, 0.74, 0.08, 0.6, 0.6),
    pour([1.05, 0.55], 1.7, 0, AMBER, 0.88, 0.05, 0.35, 0.7),
  ],
} as const;

const PICTURE = (water: string) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D ink; uniform float t, near, shape;
${NOISE}
${water}
void main(){
  vec2 p = uv * vec2(shape, 1.0); vec2 e = 1.5 / vec2(textureSize(ink, 0));
  vec4 d = texture(ink, uv);
  // which way the veils lean, from how thick they stand on either side
  vec2 lean = vec2(texture(ink, uv + vec2(e.x, 0.0)).a - texture(ink, uv - vec2(e.x, 0.0)).a, texture(ink, uv + vec2(0.0, e.y)).a - texture(ink, uv - vec2(0.0, e.y)).a);
  o = vec4(tank(p, d, lean / (0.6 + d.a)) + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 170.0, 1.0);
}`;

/** `water` is the shader's own `tank(p, ink, lean)`: the light behind, and what the ink does to it. */
export const tank =
  (dyes: readonly (readonly number[])[], water: string): OpenScene =>
  async (stage) => {
    const lay = await inks(stage);
    const picture = stage.program(PICTURE(water));
    const pours = POURS[stage.shape < 5 ? "narrow" : "wide"];
    const ink = stage.target(stage.canvas.width * 0.8, stage.canvas.height * 0.8);
    return {
      paint({ t, near }) {
        lay(ink, pours, dyes, t, near);
        picture.use({ ink: ink.tex, t, near, shape: stage.shape });
        stage.fill(null);
      },
    };
  };
