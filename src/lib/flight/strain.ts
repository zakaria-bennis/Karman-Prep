/*
 * When the device cannot keep up, everything that moves for its own sake holds still, so a press is answered
 * first: the place behind the portal, the exam card's scene and Today's embers, and every loop in the stylesheets. It is
 * felt here, twice a second, by how late the next picture comes; a second and a half of late ones is a strain, and a few easy
 * seconds end it (a strain that comes straight back rests longer). Rings that say "on its way" keep turning.
 * (Founder, 2026-12-28: with the computer full, the portal's buttons did nothing.)
 */
import gsap from "gsap";

/** How often it is felt, how late a picture is late, and how prompt it is prompt again. */
export const FEEL_MS = 500;
export const LATE_MS = 70;
const PROMPT_MS = 40;
/** Late ones in a row that make a strain. */
export const LATE_ONES = 3;
/** Still for at least this long; twice as long each time it comes straight back, up to the last. */
export const REST_MS = 6000;
const REST_MOST_MS = 60_000;

/** The strain by the numbers alone: told how late each picture was, says whether to hold still. */
export class Strain {
  held = false;
  private late = 0;
  private prompt = 0;
  private rest = REST_MS;
  private since = 0;
  private ended = -Infinity;

  feel(lateMs: number, now: number): boolean {
    this.late = lateMs > LATE_MS ? this.late + 1 : 0;
    this.prompt = lateMs < PROMPT_MS ? this.prompt + 1 : 0;
    if (!this.held && this.late >= LATE_ONES) {
      this.rest = now - this.ended < REST_MS ? Math.min(REST_MOST_MS, this.rest * 2) : REST_MS;
      this.since = now;
      this.held = true;
    } else if (this.held && now - this.since >= this.rest && this.prompt >= 4) {
      this.ended = now;
      this.held = false;
    }
    return this.held;
  }
}

/** Felt just now, and asked for by a page change that is slow to come. */
let felt = false;
let waited = false;
let held = false;
const listeners = new Set<() => void>();
/** True while moving pictures should hold still. */
export const strained = () => held;
/** Calls `fn` when a strain begins or ends. Returns the way to stop. */
export function onStrain(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** What was moving for ever and was stopped here, to be set going again. */
const css = new Set<Animation>();
const tweens = new Set<gsap.core.Animation>();
const says = '[aria-busy="true"], [role="status"], [data-play]';

function hold() {
  for (const a of document.getAnimations?.() ?? []) {
    const effect = a.effect as KeyframeEffect | null;
    if (a.playState !== "running" || effect?.getTiming().iterations !== Infinity) continue;
    if (effect.target?.closest(says)) continue;
    a.pause();
    css.add(a);
  }
  for (const t of gsap.globalTimeline.getChildren(true, true, true)) {
    if (t.paused() || !("repeat" in t) || t.repeat() !== -1) continue;
    t.pause();
    tweens.add(t);
  }
}

function letGo() {
  // one whose element has left stays as it is
  for (const a of css) if ((a.effect as KeyframeEffect | null)?.target?.isConnected) a.play();
  for (const t of tweens) if (t.parent) t.resume();
  css.clear();
  tweens.clear();
}

function settle() {
  const was = held;
  held = felt || waited;
  // also what began to move since it was held
  if (held) hold();
  if (held === was) return;
  if (!held) letGo();
  for (const fn of listeners) fn();
}

/** A page the student asked for is slow to come (true): all of it holds still until it is there (false). */
export function giveWay(on: boolean) {
  if (waited === on) return;
  waited = on;
  settle();
}

/** Feels for strain while a portal is open. Returns the way to stop. */
export function watchStrain(): () => void {
  const strain = new Strain();
  let frame = 0;
  let due = 0;
  let asked = 0;
  const came = () => {
    if (!asked) return;
    const now = performance.now();
    felt = strain.feel(now - due, now);
    asked = 0;
    settle();
  };
  const ask = () => {
    const now = performance.now();
    if (document.hidden) {
      cancelAnimationFrame(frame);
      asked = 0;
      due = now + FEEL_MS;
      return;
    }
    // the last one has still not come
    if (asked) return;
    asked = now;
    // late from when this should have run, the wait for the page's one thread included
    due = Math.min(now, due || now);
    frame = requestAnimationFrame(() => {
      came();
      due = performance.now() + FEEL_MS;
    });
  };
  const timer = window.setInterval(ask, FEEL_MS);
  return () => {
    window.clearInterval(timer);
    cancelAnimationFrame(frame);
    felt = waited = false;
    settle();
  };
}
