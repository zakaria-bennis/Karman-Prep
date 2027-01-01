"use client";

// The sky over tomorrow (Tomorrow.tsx), painted pixel by pixel on the graphics card:
//   the sky     night turning to first light, or by day a pale morning, with a few stars going out
//   the cloud   thin and high, lit from under by a sun still below the hills
//   the hills   four, one behind another, with mist lying between them
// With motion turned off it is one still moment. Without a graphics card the card keeps its plain sky.
import { useEffect, useRef, type MutableRefObject } from "react";
import { keepCanvas, letCanvasGo, makeProgram } from "@/lib/flight/gl";
import { calm } from "./homeworkMotion";
import styles from "./tomorrow.module.css";
import { MOTION_EVENT } from "@/lib/painting/motion";

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 u_res;
uniform float u_t;
uniform float u_day;
uniform float u_up;   // how far the light has come, 0 to 1
uniform float u_hz;   // where the hills begin, up from the foot

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 6; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; }
  return s;
}
// thin high cloud, in long streaks that draw together toward the horizon
float cloud(vec2 p){ float w = fbm(p * 0.55 + 4.0); return smoothstep(0.46, 0.86, fbm(p * vec2(0.62, 1.5) + w * 1.5)); }

void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float asp = u_res.x / u_res.y, up = u_up, hz = u_hz;
  vec2 sun = vec2(0.70, hz - 0.13 + 0.10 * up);
  float near = exp(-length((uv - sun) * vec2(min(asp, 3.2) * 0.62, 1.25)) * 2.1);
  float h = clamp((uv.y - hz) / (1.0 - hz), 0.0, 1.0);

  // ---- the sky ----
  vec3 top = mix(mix(vec3(0.022, 0.034, 0.095), vec3(0.055, 0.100, 0.250), up), mix(vec3(0.30, 0.44, 0.68), vec3(0.40, 0.62, 0.88), up), u_day);
  vec3 mid = mix(mix(vec3(0.040, 0.055, 0.140), vec3(0.270, 0.215, 0.400), up), mix(vec3(0.52, 0.62, 0.80), vec3(0.78, 0.84, 0.95), up), u_day);
  vec3 low = mix(mix(vec3(0.060, 0.075, 0.170), vec3(0.760, 0.400, 0.350), up), mix(vec3(0.72, 0.74, 0.84), vec3(1.00, 0.84, 0.68), up), u_day);
  vec3 col = mix(low, mid, smoothstep(0.0, 0.42, h));
  col = mix(col, top, smoothstep(0.25, 1.0, h));
  // gentler than a real one, so the button stays the brightest thing on the card
  vec3 fire = mix(vec3(1.0, 0.60, 0.40), vec3(1.0, 0.90, 0.70), u_day);
  col += fire * near * up * mix(0.40, 0.36, u_day);

  // ---- round stars, going out ----
  vec2 sp = gl_FragCoord.xy / max(u_res.y / 190.0, 1.0), id = floor(sp / 9.0);
  float star = step(0.93, hash(id)) * smoothstep(1.1, 0.2, length(sp - (id + 0.2 + 0.6 * vec2(hash(id + 3.0), hash(id + 9.0))) * 9.0));
  col += star * (1.0 - u_day) * h * mix(0.8, 0.22, up);

  // ---- cloud ----
  float z = 1.0 / (h + 0.16);
  vec2 q = vec2((uv.x - 0.5) * asp * z * 0.75, z * 1.15) + vec2(u_t * 0.012, u_t * 0.004);
  float m = cloud(q), n = cloud(q + normalize(vec2(sun.x - uv.x, 0.25)) * 0.16);
  float lit = clamp(0.5 + (m - n) * 1.7, 0.0, 1.0);
  vec3 shade = mix(mix(vec3(0.045, 0.055, 0.125), vec3(0.210, 0.170, 0.330), up), vec3(0.70, 0.72, 0.84), u_day);
  vec3 glow = mix(mix(vec3(0.10, 0.11, 0.20), mix(vec3(0.62, 0.30, 0.42), vec3(1.0, 0.60, 0.36), near * 1.5), up), mix(vec3(0.96, 0.90, 0.92), vec3(1.0, 0.93, 0.80), near), u_day);
  col = mix(col, mix(shade, glow, lit * mix(0.45, 1.0, near + 0.35)), m * 0.82 * smoothstep(0.0, 0.10, h));

  // ---- the hills, far to near ----
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float y = hz + 0.055 - k * 0.062 + (fbm(vec2(uv.x * asp * (1.1 + k * 0.5) + k * 7.3, k)) - 0.5) * (0.13 + k * 0.015);
    vec3 far = mix(mix(vec3(0.050, 0.060, 0.140), vec3(0.430, 0.260, 0.350), up), vec3(0.72, 0.74, 0.84), u_day);
    vec3 close = mix(mix(vec3(0.014, 0.020, 0.050), vec3(0.050, 0.050, 0.110), up), vec3(0.32, 0.42, 0.50), u_day);
    vec3 hill = mix(far, close, (k + 0.4) / 3.4) + fire * near * up * (1.0 - k / 3.6) * 0.30;
    hill = mix(hill, mix(far, low, 0.4), smoothstep(0.0, 0.11, y - uv.y) * (1.0 - k / 4.6) * 0.62);
    col = mix(col, hill, smoothstep(1.6 / u_res.y, -1.6 / u_res.y, uv.y - y));
  }
  // a grain too fine to see, so the wide slow fades have no bands
  col += (hash(gl_FragCoord.xy + fract(u_t)) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Slow enough for a cloud, and easy on a phone's battery, once the light has come. */
const AT_REST_MS = 45;

/** `up` is how far the light has come, 0 to 1; whoever raises it moves it, and this paints it. */
export function FirstLight({ up }: { up: MutableRefObject<number> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    keepCanvas(canvas);
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    const made = gl && makeProgram(gl, VERT, FRAG);
    if (!gl || !made) return;
    const [res, time, day, rise, hills] = ["u_res", "u_t", "u_day", "u_up", "u_hz"].map((n) =>
      gl.getUniformLocation(made.prog, n)
    );
    const isDay = () => document.documentElement.getAttribute("data-kp-mode") === "light";
    let lit = isDay() ? 1 : 0;
    let frame = 0;
    let seen = true;
    let last = 0;
    let drawn = -1;
    const began = performance.now();
    const paint = (now: number) => {
      frame = 0;
      const moving = up.current !== drawn || Math.abs((isDay() ? 1 : 0) - lit) > 0.004;
      if (moving || now - last > AT_REST_MS) {
        last = now;
        drawn = up.current;
        // the light eases between night and day when the page's mode is switched
        lit = calm() ? (isDay() ? 1 : 0) : lit + ((isDay() ? 1 : 0) - lit) * 0.08;
        // a sky is soft: one and a half dots to the point is as sharp as it gets
        const scale = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = Math.max(1, Math.round(canvas.clientWidth * scale));
        const h = Math.max(1, Math.round(canvas.clientHeight * scale));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(res, w, h);
        gl.uniform1f(time, 40 + (calm() ? 0 : (now - began) / 1000));
        gl.uniform1f(day, lit);
        gl.uniform1f(rise, up.current);
        // on a phone the button lies across the card's foot: the hills stand clear of it
        gl.uniform1f(hills, canvas.clientWidth < 520 ? 0.37 : 0.17);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        canvas.dataset.painted = "";
      }
      if (!calm() && seen && !document.hidden) wake();
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    // it rests while it is off the screen or the tab is hidden, and shows its plain sky if the phone takes it back
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) wake();
    });
    watch.observe(canvas);
    const sized = new ResizeObserver(() => {
      last = 0;
      wake();
    });
    sized.observe(canvas);
    const turned = new MutationObserver(() => {
      last = 0;
      wake();
    });
    turned.observe(document.documentElement, { attributeFilter: ["data-kp-mode"] });
    const lost = () => delete canvas.dataset.painted;
    canvas.addEventListener("webglcontextlost", lost);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener(MOTION_EVENT, wake);
    wake();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(MOTION_EVENT, wake);
      watch.disconnect();
      sized.disconnect();
      turned.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", wake);
      letCanvasGo(canvas);
    };
  }, [up]);
  return <canvas ref={ref} className={styles.sky} aria-hidden="true" />;
}
