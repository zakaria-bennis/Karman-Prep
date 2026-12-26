/*
 * Mirrored glass (founder's pick, 2026-12-25: "glass like Apple's Liquid Glass"): a slab with a rounded
 * edge that reflects the live place behind the page (lib/places/stage.ts), as it moves. How much each point reflects comes from
 * the slab's own slope there (Fresnel's law), so the face stays clear, the top catches the sky and the
 * corners catch the light. What is behind the glass shows through it.
 *
 * The sky's light is kept and its color is mostly not: a pink dusk over the midnight card would turn the
 * glass purple, which he had taken out of the card the same day.
 *
 * One WebGL context paints every pane on the page, each into its own small canvas. A pane without it (no
 * WebGL, or the phone took it back) shows the plain glass drawn in CSS under it (ending.module.css).
 */
import { onZoom, zoomed } from "@/lib/flight/hold";
import { MOTION_EVENT, prefersStill } from "@/lib/painting/motion";
import { eachPicture } from "@/lib/places/stage";

/** The place moves slowly and its reflection is soft, so this often is enough. */
const EVERY_MS = 100;
/** Sharper than this shows nothing on so soft a picture, and costs a phone memory. */
const MAX_DPR = 2;
/** The reflection is taken from a small copy of the place, then a smaller one: soft, with no stripe where the
 *  sky meets the land. */
const SKY = 64;
const SOFT = 14;

const VERTEX = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
const FRAGMENT = `
precision highp float;
uniform vec2 size;     // the pane, in CSS pixels
uniform vec2 place;    // its middle on the screen, 0 to 1
uniform float dpr, round, day;
uniform sampler2D sky_;

float edge(vec2 p) {
  vec2 q = abs(p - size * .5) - size * .5 + round;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - round;
}
float height(vec2 p) {
  float k = 1. - clamp(-edge(p) / 13., 0., 1.);
  return 9. * pow(max(0., 1. - k * k * k * k), .25);
}
vec3 sky(vec2 at) {
  vec3 c = vec3(0.);
  for (int i = -2; i <= 2; i++)
    for (int j = -2; j <= 2; j++)
      c += texture2D(sky_, clamp(at + vec2(float(i), float(j)) * .03, .01, .99)).rgb;
  c /= 25.;
  // never all dark: under a starry sky the glass still shows
  float light = .36 + .6 * dot(c, vec3(.3, .59, .11));
  vec3 night = mix(light * vec3(.72, .95, 1.2), c, .1);
  return mix(night * night * 1.3, mix(vec3(light), c, .2) * .2 + .9, day);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  float d = edge(p);
  vec2 slope = vec2(height(p + vec2(.6, 0.)) - height(p - vec2(.6, 0.)),
                    height(p + vec2(0., .6)) - height(p - vec2(0., .6))) / 1.2;
  vec3 n = normalize(vec3(-slope, 1.));
  vec3 r = reflect(vec3(0., 0., -1.), n);
  float fresnel = .045 + .955 * pow(1. - max(0., n.z), 4.);
  // the slab leans back a little, so its face looks up at the sky
  vec2 across = p / size;
  float band = smoothstep(0., .9, 1.12 - across.y - .22 * across.x);
  vec2 at = vec2(place.x * .8 + .1 + (across.x - .5) * .7 + r.x * .1,
                 .06 + .3 * (1. - across.y) + place.y * .2 - r.y * .08);
  float mirror = clamp(fresnel * .75 + .42 * band * band, 0., .8);
  vec3 lit = sky(at) * mirror;
  // the glass itself: a shade darker than the card at night, a little warmer by day
  float body = mix(.14, .07, day);
  vec3 tint = mix(vec3(.02, .04, .1), vec3(.42, .22, .08), day);
  float cover = mirror + (1. - mirror) * body;
  vec3 col = lit + tint * (1. - mirror) * body;
  // by day a light edge does not show on a light card, so the slab's foot casts a fine line of shade
  float foot = day * smoothstep(3., .4, -d) * smoothstep(-.2, .9, n.y) * .3;
  col = mix(col, vec3(.36, .18, .06), foot * (1. - mirror * .5));
  cover = max(cover, foot);
  // the light itself, in two corners
  float lamp = pow(max(0., dot(r, normalize(vec3(-.45, -.8, .55)))), 26.) * .8
             + pow(max(0., dot(r, normalize(vec3(.5, .75, .5)))), 30.) * .45;
  col += vec3(.92, .96, 1.) * lamp;
  cover = min(1., cover + lamp);
  float inside = clamp(.5 - d * dpr, 0., 1.);
  gl_FragColor = vec4(min(col, vec3(cover)), cover) * inside;
}`;

interface Painter {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  set: (name: string, ...v: number[]) => void;
}

const panes = new Set<HTMLCanvasElement>();
const seen = new Set<HTMLCanvasElement>();
let painter: Painter | null = null;
let small: CanvasRenderingContext2D | null = null;
let soft: CanvasRenderingContext2D | null = null;
/** The still picture under the live place, for when the place is not drawn. */
let still: { url: string; image: HTMLImageElement } | null = null;
/** Nothing of the live place is in the copy yet. */
let fresh = true;
/** When the live place was last copied. */
let kept = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let frame = 0;
let stop: (() => void) | null = null;

function makePainter(): Painter | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [key, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
  ] as const) {
    gl.texParameteri(gl.TEXTURE_2D, key, value);
  }
  canvas.addEventListener("webglcontextlost", () => {
    // given back below, and another may be at work by now
    if (painter?.canvas !== canvas) return;
    // the phone took it back: the panes show their plain glass from here on
    painter = null;
    for (const pane of panes) pane.removeAttribute("data-lit");
    rest();
  });
  const at = new Map<string, WebGLUniformLocation | null>();
  const set = (name: string, ...v: number[]) => {
    if (!at.has(name)) at.set(name, gl.getUniformLocation(program, name));
    const where = at.get(name) ?? null;
    if (v.length === 2) gl.uniform2f(where, v[0], v[1]);
    else gl.uniform1f(where, v[0]);
  };
  return { canvas, gl, set };
}

/** Keeps a small copy of the place, taken as it is drawn: the only moment its pixels can be read. */
function keep(picture: HTMLCanvasElement) {
  const now = performance.now();
  if (!seen.size || (!fresh && now - kept < EVERY_MS - 5)) return;
  small ??= smallCopy();
  if (!small) return;
  kept = now;
  // each look is laid softly over the last, so no single picture flickers in the glass
  small.globalAlpha = fresh ? 1 : 0.35;
  small.drawImage(picture, 0, 0, SKY, SKY);
  small.globalAlpha = 1;
  fresh = false;
}

const smallCopy = () =>
  Object.assign(document.createElement("canvas"), { width: SKY, height: SKY }).getContext("2d");

/** Has what is behind the page, small. False while there is nothing to copy yet. */
function look(): boolean {
  small ??= smallCopy();
  if (!small) return false;
  // copied as it was drawn (keep, below)
  if (!fresh && document.querySelector(".kp-place-stage[data-on]:not([data-still])")) return true;
  const world = [...document.querySelectorAll(".kp-place")].at(-1);
  const url = world && /url\("?([^")]+)"?\)/.exec(getComputedStyle(world).backgroundImage)?.[1];
  if (!url) return false;
  if (still?.url !== url) {
    const image = new Image();
    still = { url, image };
    image.onload = () => paintSoon();
    image.src = url;
  }
  if (!still.image.complete || !still.image.naturalWidth) return false;
  small.globalAlpha = 1;
  small.drawImage(still.image, 0, 0, SKY, SKY);
  fresh = true;
  return true;
}

/** The small copy made smaller still, ready for the glass. */
function soften(): HTMLCanvasElement | null {
  if (!look() || !small) return null;
  soft ??= Object.assign(document.createElement("canvas"), {
    width: SOFT,
    height: SOFT,
  }).getContext("2d");
  if (!soft) return null;
  soft.imageSmoothingQuality = "high";
  soft.drawImage(small.canvas, 0, 0, SOFT, SOFT);
  return soft.canvas;
}

function paint() {
  frame = 0;
  if (!painter || !seen.size || zoomed()) return;
  const sky = soften();
  if (!sky) return;
  const { canvas, gl, set } = painter;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, sky);
  const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
  const day = document.documentElement.getAttribute("data-kp-mode") === "dark" ? 0 : 1;
  for (const pane of seen) {
    const box = pane.getBoundingClientRect();
    const w = Math.round(pane.offsetWidth * dpr);
    const h = Math.round(pane.offsetHeight * dpr);
    const to = pane.getContext("2d");
    if (!w || !h || !to) continue;
    // the painter only grows, and paints in its lower left corner
    if (canvas.width < w) canvas.width = w;
    if (canvas.height < h) canvas.height = h;
    gl.viewport(0, 0, w, h);
    set("size", w / dpr, h / dpr);
    set(
      "place",
      (box.left + box.width / 2) / window.innerWidth,
      (box.top + box.height / 2) / window.innerHeight
    );
    set("dpr", dpr);
    set("round", parseFloat(getComputedStyle(pane).borderTopLeftRadius) || 0);
    set("day", day);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (pane.width !== w || pane.height !== h) {
      pane.width = w;
      pane.height = h;
    } else to.clearRect(0, 0, w, h);
    to.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
    pane.setAttribute("data-lit", "");
  }
}

function paintSoon() {
  if (!frame) frame = requestAnimationFrame(paint);
}

function rest() {
  if (timer) clearTimeout(timer);
  timer = null;
}

/** Paints now, and keeps painting while a pane is on the screen and the place moves. */
function run() {
  rest();
  if (!painter || !seen.size || document.visibilityState !== "visible") return;
  paintSoon();
  if (!prefersStill()) timer = setTimeout(run, EVERY_MS);
}

function start() {
  painter = makePainter();
  fresh = true;
  const onScroll = () => {
    if (!prefersStill()) paintSoon();
  };
  const onMode = new MutationObserver(() => {
    fresh = true;
    run();
  });
  onMode.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-kp-mode"],
  });
  window.addEventListener("scroll", onScroll, { passive: true, capture: true });
  window.addEventListener("resize", run);
  window.addEventListener(MOTION_EVENT, run);
  document.addEventListener("visibilitychange", run);
  const offZoom = onZoom(run);
  const offPlace = eachPicture(keep);
  stop = () => {
    rest();
    cancelAnimationFrame(frame);
    frame = 0;
    onMode.disconnect();
    offZoom();
    offPlace();
    window.removeEventListener("scroll", onScroll, { capture: true });
    window.removeEventListener("resize", run);
    window.removeEventListener(MOTION_EVENT, run);
    document.removeEventListener("visibilitychange", run);
    const gone = painter;
    painter = null;
    // a phone keeps few of these alive: give it back now
    gone?.gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}

/** Keeps this canvas painted as mirrored glass until the returned function is called. */
export function mirror(pane: HTMLCanvasElement): () => void {
  if (typeof IntersectionObserver !== "function" || typeof ResizeObserver !== "function")
    return () => {};
  if (!panes.size) start();
  panes.add(pane);
  const onSeen = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) seen.add(pane);
    else seen.delete(pane);
    run();
  });
  const onSize = new ResizeObserver(paintSoon);
  onSeen.observe(pane);
  onSize.observe(pane);
  return () => {
    onSeen.disconnect();
    onSize.disconnect();
    panes.delete(pane);
    seen.delete(pane);
    if (!panes.size) {
      stop?.();
      stop = null;
    }
  };
}
