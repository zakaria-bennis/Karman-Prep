// The chosen palette, laid over the real components' own colour settings (dev pages only). Kept apart
// from the client components so a server page can call it too.
import type { Palette } from "./directions";

/** The palette, laid over the real components' own colour settings. */
export function paletteCss(p: Palette, kind: string) {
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
