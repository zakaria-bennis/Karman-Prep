"use client";

// A character as an animal of its own. With a feeling it acts once and then rests, as Karman does; without one it rests, and
// it can be made to look somewhere (`animalIn(el).look`). A student who asked for less motion, or has pinched in to read,
// sees a feeling's best moment held still.
import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { usePinched } from "@/components/learn/quiz-shell/use-pinched";
import { widthOf } from "@/components/portal/karman/Karman";
import { useStill } from "@/lib/painting/useStill";
import {
  NO_LAG,
  type Animal,
  type Blow,
  type Drawn,
  type Feeling,
  type Held,
  type Slot,
  type Solids,
} from "./kinds";
import { lasts, poseAt, swinging } from "./play";
import { clamp } from "./solid";

type Handle = {
  /** Turns its head: right and up, each from -1 to 1. */
  look(right: number, up: number): void;
  /** Holds it blowing on the embers, or lets go. */
  blow(b: Blow | null): void;
};
const handles = new WeakMap<Element, Handle>();
/** The animal drawn inside an element, if one is. */
export const animalIn = (el: Element): Handle | undefined => {
  const svg = el.querySelector("[data-animal]");
  return svg ? handles.get(svg) : undefined;
};

const HTML = ["mane", "neck", "body", "over", "eyes", "hat"] as const;
const FLAT: Slot[] = ["neck", "eyes", "side", "head"];

/** Puts a picture on the screen, touching only what changed since the last. */
function painter(svg: SVGSVGElement) {
  const at = (name: string) => svg.querySelectorAll(`[data-l="${name}"]`);
  const html = HTML.map((k) => [k, svg.querySelector(`[data-l="${k}"]`)] as const);
  const flat = FLAT.map((k) => [k, at(`plane-${k}`)] as const);
  const [neckAt, headAt, chin, skull] = ["neckAt", "headAt", "chin", "skull"].map(at);
  let last: Partial<Drawn> = {};
  const put = (els: NodeListOf<Element>, name: string, value: string) =>
    els.forEach((el) => el.setAttribute(name, value));
  return (d: Drawn) => {
    // an animal with nothing of its own before a hat has no `over`, and most have no mane
    for (const [k, el] of html) if (el && d[k] !== last[k]) el.innerHTML = d[k] ?? "";
    for (const [k, els] of flat) put(els, "transform", d.plane[k]);
    put(neckAt, "transform", d.neckAt);
    put(headAt, "transform", d.headAt);
    put(chin, "d", d.chin);
    put(skull, "d", d.skull);
    last = d;
  };
}

export function AnimalArt({
  animal,
  feeling,
  size,
  narrow,
  start = true,
  wait = 0.25,
  solids,
  flats,
  round = false,
}: {
  animal: Animal;
  feeling?: Feeling;
  /** How wide the drawing is, in pixels, and how wide on a phone. */
  size: number;
  narrow?: number;
  /** It waits at rest until this is true, then `wait` seconds more. */
  start?: boolean;
  wait?: number;
  /** What it wears that is made for its head, and what is still a flat drawing. */
  solids: Solids;
  flats: Partial<Record<Slot, ReactNode>>;
  /** The flat thing on its head goes round all of it. */
  round?: boolean;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const id = useId().replace(/[^\w-]/g, "");
  const reduced = useStill();
  const pinched = usePinched();
  const still = reduced || pinched;
  const [head, eyes, neck] = (["head", "eyes", "neck"] as const).map(
    (k) => !!(solids[k] ?? flats[k])
  );
  const has = useMemo(() => ({ head, eyes, neck }), [head, eyes, neck]);
  const first = useMemo(
    () => animal.draw(animal.rest, NO_LAG, solids, id, has),
    [animal, solids, id, has]
  );
  // a flat drawing would stand out past the edge of a head turned far round, so with one on it turns only a little
  const ease = flats.head || flats.eyes || flats.side ? 0.4 : 1;
  const worn = useRef({ solids, ease, has });
  const again = useRef<(() => void) | null>(null);
  /** React has drawn it at rest, and nothing has moved it since. */
  const asDrawn = useRef(true);
  // a thing put on in the middle of an act goes on the head as it is held now
  useLayoutEffect(() => {
    worn.current = { solids, ease, has };
    again.current?.();
  }, [solids, ease, has]);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const paint = painter(el);
    const swing = swinging(animal);
    const end = feeling && start ? lasts(animal, feeling) : 0;
    const aim = { yaw: 0, pitch: 0 };
    const want = { yaw: 0, pitch: 0 };
    let blow: Blow | null = null;
    let t = end ? -wait : 0;
    let last: number | null = null;
    let frame = 0;
    let lag = NO_LAG;
    const pose = (): Held => {
      if (still && feeling && !blow)
        return { ...poseAt(animal, feeling, animal.acts[feeling].held), ...animal.still };
      const p =
        feeling && start
          ? poseAt(animal, feeling, Math.max(0, Math.min(t, end)))
          : { ...animal.rest };
      if (blow) return { ...p, ...animal.blowing(blow) };
      p.yaw = clamp(p.yaw + aim.yaw, -40, 40);
      p.pitch = clamp(p.pitch + aim.pitch, -20, 20);
      return p;
    };
    const show = () => {
      asDrawn.current = false;
      const p = pose();
      p.yaw *= worn.current.ease;
      p.pitch *= worn.current.ease;
      paint(animal.draw(p, lag, worn.current.solids, id, worn.current.has));
    };
    const step = (now: number) => {
      // a page left in the background holds it where it was
      const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      t += dt;
      const k = 1 - Math.exp(-dt * 7);
      aim.yaw += (want.yaw - aim.yaw) * k;
      aim.pitch += (want.pitch - aim.pitch) * k;
      lag = swing(pose(), dt);
      const settled =
        Math.abs(want.yaw - aim.yaw) + Math.abs(want.pitch - aim.pitch) < 0.05 &&
        Math.abs(lag.hat) + Math.abs(lag.tails) + lag.own.reduce((s, v) => s + Math.abs(v), 0) <
          0.05;
      const done = t >= end && settled;
      // it comes to rest exactly where it began
      if (done) {
        lag = NO_LAG;
        Object.assign(aim, want);
      }
      show();
      frame = done ? 0 : requestAnimationFrame(step);
      if (!frame) last = null;
    };
    const wake = () => {
      if (!frame && !still) frame = requestAnimationFrame(step);
    };
    handles.set(el, {
      look(right, up) {
        want.yaw = clamp(right, -1, 1) * 30;
        want.pitch = clamp(up, -1, 1) * 14;
        wake();
      },
      blow(b) {
        blow = b;
        show();
      },
    });
    again.current = show;
    // a wardrobe opens with up to 100 of them: one at rest is already drawn as it should be
    if (feeling || !asDrawn.current) show();
    if (end) wake();
    return () => {
      cancelAnimationFrame(frame);
      handles.delete(el);
      again.current = null;
    };
  }, [animal, feeling, start, wait, still, id]);

  const order = round
    ? [...animal.order.filter((place) => place !== "head"), "head" as const]
    : animal.order;
  /** A flat drawing where the head is, with its shadow on the face under it. */
  const onHead = (slot: Slot) =>
    flats[slot] && (
      <>
        <g clipPath={`url(#${id}skull)`}>
          <g transform="translate(1 3.4)" opacity="0.3">
            <g data-l={`plane-${slot}`} transform={first.plane[slot]} filter={`url(#${id}dark)`}>
              {flats[slot]}
            </g>
          </g>
        </g>
        <g data-l={`plane-${slot}`} transform={first.plane[slot]}>
          {flats[slot]}
        </g>
      </>
    );
  const html = (name: (typeof HTML)[number]) => (
    <g data-l={name} dangerouslySetInnerHTML={{ __html: first[name] ?? "" }} />
  );
  return (
    <svg
      ref={svg}
      viewBox="-60 -112 120 128"
      data-animal
      data-feeling={feeling}
      aria-hidden="true"
      focusable="false"
      // a chat's or a button's own icon styles must not outline it
      style={{
        display: "block",
        flex: "none",
        width: widthOf(size, narrow),
        height: "auto",
        aspectRatio: "120 / 128",
        overflow: "visible",
        stroke: "none",
      }}
    >
      <defs>
        <clipPath id={`${id}skull`}>
          <path data-l="skull" d={first.skull} />
        </clipPath>
        {Object.keys(flats).length > 0 && (
          <filter id={`${id}dark`} x="-0.2" y="-0.2" width="1.4" height="1.4">
            <feColorMatrix values="0 0 0 0 0.16 0 0 0 0 0.09 0 0 0 0 0.04 0 0 0 1 0" />
          </filter>
        )}
      </defs>
      {first.mane && (
        <g data-l="headAt" transform={first.headAt}>
          {html("mane")}
        </g>
      )}
      <g data-l="neckAt" transform={first.neckAt}>
        {html("neck")}
        {flats.neck && (
          <g data-l="plane-neck" transform={first.plane.neck}>
            {flats.neck}
          </g>
        )}
      </g>
      <g data-l="headAt" transform={first.headAt}>
        {html("body")}
        {order.map((place) => (
          <Fragment key={place}>
            {place !== "over" && onHead(place)}
            {place === "over" && html("over")}
            {place === "eyes" && html("eyes")}
            {place === "head" && html("hat")}
          </Fragment>
        ))}
      </g>
    </svg>
  );
}
