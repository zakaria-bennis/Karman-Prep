// Lamplight, drawn by the graphics chip: a handful of soft pools of light added together, and then, like a
// real eye or film, never brighter than it can be. No edges, no lumps, no steps.

/** x, y, size (all in the page's own points) and strength. */
export type Pool = [number, number, number, number];
export const POOLS = 48;

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = `precision highp float;
uniform vec4 pools[${POOLS}];
uniform vec2 page;
uniform float scale;
uniform vec3 deep;
uniform vec3 warm;
uniform float most;
void main(){
  vec2 at = vec2(gl_FragCoord.x, page.y * scale - gl_FragCoord.y) / scale;
  float sum = 0.;
  for (int i = 0; i < ${POOLS}; i++) {
    vec2 d = (at - pools[i].xy) / max(pools[i].z, 1.);
    sum += pools[i].w * exp(-dot(d, d));
  }
  float a = 1. - exp(-sum);
  // a grain too small to see, so the long fade shows no bands
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  float o = clamp(a * most + grain / 160. * step(.004, a), 0., 1.);
  gl_FragColor = vec4(mix(deep, warm, a * a) * o, o);
}`;

type Look = { deep: number[]; warm: number[]; most: number };
export type Lamplight = {
  /** False once the device has taken the drawing surface back. */
  ready(): boolean;
  size(width: number, height: number, look: Look): void;
  draw(pools: Pool[]): void;
};

/** Null where the device cannot draw it; the hint then simply opens. */
export function lamplight(canvas: HTMLCanvasElement): Lamplight | null {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const list = new Float32Array(POOLS * 4);
  return {
    ready: () => !gl.isContextLost(),
    size(width, height, { deep, warm, most }) {
      // light has no fine detail: a third of the screen's points is plenty
      const scale = 1 / 3;
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at("page"), width, height);
      gl.uniform1f(at("scale"), scale);
      gl.uniform3fv(at("deep"), deep);
      gl.uniform3fv(at("warm"), warm);
      gl.uniform1f(at("most"), most);
    },
    draw(pools) {
      list.fill(0);
      pools.forEach((p, i) => list.set(p, i * 4));
      gl.uniform4fv(at("pools"), list);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
