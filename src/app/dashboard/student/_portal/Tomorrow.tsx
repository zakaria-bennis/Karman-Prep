"use client";

// The day is done, and tomorrow comes up (founder, 2026-12-25): tomorrow's first task rises into the place the
// finished ones had, by name, with the one bright Start, and first light rises behind it. A Cohort or Private
// student gets the weakest skill from their last exam instead (ahead.ts picks). It comes up only when the day is
// finished with the page open; on any other visit it is simply there.
import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import type { Begun } from "@/lib/portal/begun";
import type { Ahead } from "./ahead";
import { FirstLight } from "./FirstLight";
import { calm } from "./homeworkMotion";
import { StartArrow } from "./StartArrow";
import styles from "./tomorrow.module.css";

/** The row under it, Want more?, opens its own room as the card settles, so nothing beside it jumps. */
function open(line: gsap.core.Timeline, more: HTMLElement, day: HTMLElement) {
  const box = getComputedStyle(more);
  const gap = parseFloat(getComputedStyle(more.parentElement ?? more).rowGap) || 0;
  const foot = day.getBoundingClientRect().bottom;
  const above = [...(more.parentElement?.children ?? [])].filter(
    (el) => Math.abs(el.getBoundingClientRect().bottom - foot) < 2
  );
  line
    .fromTo(
      more,
      {
        height: 0,
        minHeight: 0,
        paddingTop: 0,
        paddingBottom: 0,
        overflow: "hidden",
        opacity: 0,
      },
      {
        height: more.offsetHeight,
        paddingTop: box.paddingTop,
        paddingBottom: box.paddingBottom,
        duration: 0.6,
        ease: "power3.inOut",
        clearProps: "height,minHeight,paddingTop,paddingBottom,overflow",
      },
      1.15
    )
    // the page is a grid, so the empty row still brings a gap: the panels above it lend theirs until it opens
    .fromTo(
      above,
      { marginBottom: -gap },
      { marginBottom: 0, duration: 0.6, ease: "power3.inOut", clearProps: "marginBottom" },
      1.15
    )
    .to(more, { opacity: 1, duration: 0.4, clearProps: "opacity" }, 1.4);
}

export function Tomorrow({
  ahead,
  begun,
  waits,
  onStart,
}: {
  ahead: Ahead;
  /** Started and left: how far they got. */
  begun?: Begun;
  /** One thing is still left today: it is made ready out of sight, so nothing stalls when it comes up. */
  waits: boolean;
  onStart: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const up = useRef(waits ? 0 : 1);
  const waited = useRef(waits);
  /** How tall the day stood with its last task. */
  const held = useRef(0);
  useLayoutEffect(() => {
    if (waits) held.current = root.current?.parentElement?.offsetHeight ?? 0;
  });
  // before the page is painted, so it is never seen standing there and then rising
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || waits || !waited.current) return;
    waited.current = false;
    if (calm()) {
      up.current = 1;
      return;
    }
    const body = el.parentElement;
    const line = gsap.timeline();
    const round = getComputedStyle(el).borderTopLeftRadius;
    line
      .fromTo(
        el,
        { clipPath: `inset(100% 0% 0% 0% round ${round})` },
        {
          clipPath: `inset(0% 0% 0% 0% round ${round})`,
          duration: 0.95,
          ease: "power3.out",
          clearProps: "clipPath",
        },
        0
      )
      .fromTo(
        el.querySelector("canvas"),
        { yPercent: 22 },
        { yPercent: 0, duration: 1.5, ease: "power3.out" },
        0
      )
      .fromTo(up, { current: 0 }, { current: 1, duration: 2, ease: "sine.inOut" }, 0)
      .fromTo(
        el.querySelectorAll("[data-word]"),
        { y: 26, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, stagger: 0.12, ease: "power3.out" },
        0.4
      )
      .fromTo(
        el.querySelector("[data-go]"),
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" },
        0.95
      );
    // the room the last task left is where it starts from, so the page never closes up first
    const room = held.current - (body?.offsetHeight ?? 0) + el.offsetHeight;
    // on a phone the day is only as tall as its work: what lies under it is moved down with it
    if (window.innerWidth < 960)
      line.fromTo(
        el,
        { height: Math.max(0, room), minHeight: 0, flexGrow: 0 },
        {
          height: el.offsetHeight,
          duration: 0.8,
          ease: "power3.out",
          clearProps: "height,minHeight,flexGrow",
        },
        0
      );
    const day = el.closest("section");
    const more = day?.parentElement?.querySelector<HTMLElement>("[data-more]");
    if (day && more) open(line, more, day);
    return () => {
      // left before it had finished: whatever comes back is already up
      line.progress(1).kill();
    };
  }, [waits]);
  // finished too, the next one takes its words' place
  const shown = useRef(ahead.piece.id);
  useEffect(() => {
    if (shown.current === ahead.piece.id) return;
    shown.current = ahead.piece.id;
    if (!root.current || waits || calm()) return;
    gsap.fromTo(
      root.current.querySelectorAll("[data-word]"),
      { y: 14, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, stagger: 0.07, ease: "power3.out" }
    );
  }, [ahead.piece.id, waits]);
  const press = begun ? "Keep going" : "Start now";
  return (
    <div
      ref={root}
      role="group"
      aria-label={ahead.line}
      className={styles.tomorrow}
      data-waits={waits || undefined}
      data-short={ahead.piece.id.startsWith("exam:") || undefined}
      inert={waits}
    >
      <FirstLight up={up} />
      <p>
        <span data-word>{ahead.line}</span>
        <b data-word>{ahead.piece.name}</b>
        <small data-word>{begun ? `${begun.answered} of ${begun.total}` : ahead.much}</small>
      </p>
      <span data-go>
        <button
          type="button"
          className={`${kit.go} ${kit.start}`}
          aria-label={`${press}: ${ahead.piece.name}`}
          onClick={onStart}
        >
          {press}
          <StartArrow />
        </button>
      </span>
    </div>
  );
}
