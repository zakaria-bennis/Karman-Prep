"use client";

// Draws one direction of the options round behind the real page, and lays its palette over the real
// components (/dev/backdrops). The live landscape is kept from starting by page.tsx (STOP_LIVE), so what is
// measured here is the direction alone. Dev only.
import { useEffect, useRef } from "react";
import { byKind, type Kind, type Palette } from "./directions";
import { runShader } from "./gl";
import { CLOUDS, WINDOW } from "./shaders";
import { paintCloud, paintValley } from "./wash";
import "./backdrops.css";

const reduced = () =>
  typeof window !== "undefined" &&
  (matchMedia("(prefers-reduced-motion: reduce)").matches ||
    new URLSearchParams(location.search).get("still") === "1");

function Shader({
  frag,
  dark,
  scale,
  fps,
  offset,
}: {
  frag: string;
  dark: boolean;
  scale: number;
  fps: number;
  offset: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const phone = innerWidth < 700;
    const run = runShader(el, frag, {
      scale: phone ? scale * 1.4 : scale,
      fps,
      dark: dark ? 1 : 0,
      still: reduced(),
      offset,
    });
    el.parentElement?.setAttribute("data-painted", "");
    return () => run?.stop();
  }, [frag, dark, scale, fps, offset]);
  return <canvas ref={ref} className="bp-fill" />;
}

function Wash({ dark }: { dark: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const c1 = useRef<HTMLCanvasElement>(null);
  const c2 = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !c1.current || !c2.current) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const ms = paintValley(el, dark, dpr);
    paintCloud(c1.current, dark, dpr, 11);
    paintCloud(c2.current, dark, dpr, 29);
    (window as unknown as { __bpPaintMs?: number }).__bpPaintMs = ms;
    el.parentElement?.setAttribute("data-painted", "");
  }, [dark]);
  return (
    <>
      <canvas ref={ref} className="bp-fill" />
      <canvas ref={c1} className="bp-cloud bp-cloud-1" />
      <canvas ref={c2} className="bp-cloud bp-cloud-2" />
    </>
  );
}

/** NASA photograph ISS027-E-012224 (Expedition 27, 12 April 2011: sunset over western South America from the
 *  Space Station), cropped to its lower part to drop the lens flare. NASA images are not copyrighted (public
 *  domain); NASA does not endorse Karman. Source: NASA Johnson Space Center, Gateway to Astronaut Photography
 *  of Earth. */
function Earth() {
  return (
    <picture>
      <source media="(max-width: 700px)" srcSet="/dev/backdrops/earth-limb-1280.jpg" />
      <img
        className="bp-fill bp-photo"
        src="/dev/backdrops/earth-limb-2400.jpg"
        alt=""
        decoding="async"
        fetchPriority="high"
      />
    </picture>
  );
}

/** The palette, laid over the real components' own colour settings. */
function paletteCss(p: Palette, kind: Kind) {
  const a = `html[data-bp="${kind}"]`;
  return `
${a} body, ${a} .bp-stage { background: ${p.ground}; }
${a} .ks.lit[data-mode] { --cream: ${p.text}; --mist: transparent; }
${a} .ks.lit[data-mode] .lede, ${a} .ks.lit[data-mode] .fine { color: ${p.text}; }
${a} .ks.lit[data-mode] .btn { background: ${p.accent}; color: ${p.onAccent}; }
${a} .ks.lit[data-mode] .btn .go { color: ${p.onAccent}; }
${a} .ks.lit[data-mode] .hd .cta { background: ${p.accent}; color: ${p.onAccent}; }
${a} .ks.lit[data-mode] .claim-pill { background: ${p.text}; color: ${p.ground}; }
${a} .kp-shell { --ink: ${p.text}; --mute: ${p.muted}; --line: ${p.line}; --card: ${p.card}; --accent: ${p.accent}; --accent-ink: ${p.onAccent}; }
${a} [data-bp-shell] { --ink: ${p.text}; --glass: ${p.glass}; --lens: ${p.line}; --glass-edge: ${p.line}; --glass-shine: transparent; --on-ink: ${p.ground}; }
${a} .kp-shell, ${a} [data-bp-shell] { --go: ${p.accent}; --on-go: ${p.onAccent}; --clay: ${p.accent}; }
${a} .ks.lit[data-mode] .btn { box-shadow: none !important; animation: none !important; }
${a} [class*="kit_go__"] { --kit-go: ${p.accent} !important; --kit-on-go: ${p.onAccent} !important; }
${a} :is([class*="homework_exam__"], [class*="homework_daily__"], [class*="homeworkChallenge_small__"], [class*="homework_classButton__"]) { background: ${p.glass} !important; border-color: ${p.line} !important; box-shadow: none !important; color: ${p.text}; }
${a} :is([class*="homework_molten__"], [class*="homework_ember__"]) { display: none; }
${a} [data-bp-quiz] { --quiz-panel: ${p.glass}; --quiz-bar: ${p.glass}; --quiz-text: ${p.text}; --quiz-text-muted: ${p.muted}; --quiz-line: ${p.line}; --quiz-accent: ${p.accent}; --quiz-go: ${p.accent}; --quiz-on-go: ${p.onAccent}; --quiz-lens: ${p.line}; --quiz-edge: ${p.line}; }
`;
}

export default function Backdrop({ kind, mode }: { kind: Kind; mode: "dark" | "light" }) {
  const dark = mode === "dark";
  const d = byKind(kind);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-bp", kind);
    root.setAttribute("data-bp-mode", mode);
    /* tag the portal's and the quiz's own colour holders, whose class names are hashed */
    const tag = () => {
      document.querySelectorAll<HTMLElement>("[class*='shell'][class*='_shell']").forEach((el) => {
        if (el.className.includes("quiz")) el.setAttribute("data-bp-quiz", "");
        else el.setAttribute("data-bp-shell", "");
      });
    };
    tag();
    const mo = new MutationObserver(tag);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [kind, mode]);
  if (kind === "live" || !d) return null;
  const p = dark ? d.dark : d.light;
  return (
    <>
      <style>{paletteCss(p, kind)}</style>
      <div className="bp-stage" data-kind={kind} aria-hidden="true">
        {kind === "earth" && <Earth />}
        {kind === "clouds" && <Shader frag={CLOUDS} dark={dark} scale={0.5} fps={30} offset={40} />}
        {kind === "window" && (
          <Shader frag={WINDOW} dark={dark} scale={0.25} fps={30} offset={12} />
        )}
        {kind === "wash" && <Wash dark={dark} />}
        <div className="bp-grain" />
      </div>
    </>
  );
}
