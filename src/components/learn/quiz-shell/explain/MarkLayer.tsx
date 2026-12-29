"use client";
// The explanation's light on the question itself (founder, 2026-12-23): the pieces a step talks about take a
// color, in the passage, the question, the choices, the table and the graph. It is painted behind the words,
// like the highlighter's (AnnotationLayer.tsx), so the question's own DOM is never changed. What can be
// skipped goes gray, a name can stand over a word ("singular"), and a word can be tapped for its meaning.
import { motion } from "framer-motion";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Tone } from "@/lib/explanations/guide";
import { useShellMotion } from "../motion";
import { useExplained } from "./explained";
import { intoSight, type Span } from "./into-sight";
import {
  cellOf,
  linesOf,
  rangesOf,
  saysValue,
  swatchOf,
  valueBoxes,
  withMarks,
  type Box,
} from "./lit-places";
import styles from "./marks.module.css";
import { onlyMarksDiffer } from "./choice-words";
import { MeaningButtons } from "./Meanings";
import { moveWord } from "./moved-word";
import { fitOf, headingsSaid, letGo, slideTo } from "./wide-table";
import { whenMoved } from "./when-moved";

type Lit = {
  id: string;
  host: Element | null;
  cell: boolean;
  ranges: Range[];
  boxes: Box[];
  /** The table's own cell. */
  at?: Element | null;
  /** A bar's square in the legend. */
  swatch?: ReturnType<typeof swatchOf>;
};

type Name = {
  key: string;
  text: string;
  left: number;
  top: number;
  bad: boolean;
  /** Under its word, where the room over it is taken. */
  foot?: boolean;
};

const EASE = [0.16, 1, 0.3, 1] as const;

/** Two names on one line never run into each other: the second moves right a little, and where that is not
 *  enough it goes under its word. Where that place is taken too, by the name of the next line or by another one
 *  that has moved, it is left out: two names over each other cannot be read. */
export function apart(names: readonly Name[], room: number): Name[] {
  const wide = (n: Name) => n.text.length * 7 + 6;
  const out: Name[] = [];
  for (const n of [...names].sort((a, b) => a.top - b.top || a.left - b.left)) {
    // where the name stands once it is kept inside the pane
    const left = Math.min(n.left, room - wide(n));
    const hit = out.find(
      (o) =>
        !o.foot && Math.abs(o.top - n.top) < 8 && left < o.left + wide(o) && o.left < left + wide(n)
    );
    const moved = hit ? hit.left + wide(hit) : n.left;
    const fits = moved - n.left < 30 && moved + wide(n) < room;
    out.push(hit && !fits ? { ...n, foot: true } : { ...n, left: moved });
  }
  // the heights are those of marks.module.css: a name is 13 px high and stands 14 px over or 27 px under the top
  const high = (n: Name) => n.top + (n.foot ? 27 : -14);
  const start = (n: Name) => Math.min(n.left, room - wide(n));
  const cross = (a: Name, b: Name) =>
    Math.abs(high(a) - high(b)) < 13 &&
    start(a) < start(b) + wide(b) &&
    start(b) < start(a) + wide(a);
  return out.filter(
    (n, i) => !n.foot || !out.some((o, k) => o !== n && (!o.foot || k < i) && cross(n, o))
  );
}

/** A question's own figure, or the one an explanation draws. */
const FIGURE = "[data-ink-figure], [data-stage]";

/** Words that step back: drawn by the browser itself, on the letters, where it can. The color is worked out
 *  here, since inside a highlight "the text's own color" is not the text's. */
function useGray(ranges: Range[], pane: () => HTMLElement | null) {
  const name = `kp-gray-${useId().replace(/\W/g, "")}`;
  const [css, setCss] = useState("");
  useEffect(() => {
    if (!ranges.length || typeof Highlight === "undefined" || !CSS.highlights) return;
    const el = pane();
    const ink = el ? getComputedStyle(el).color : "gray";
    setCss(`::highlight(${name}) { color: color-mix(in srgb, ${ink} 34%, transparent); }`);
    CSS.highlights.set(name, new Highlight(...ranges));
    return () => {
      CSS.highlights.delete(name);
      setCss("");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the pane is the same one for as long as this is
  }, [ranges, name]);
  return css;
}

export function MarkLayer() {
  const explained = useExplained();
  const holder = useRef<HTMLDivElement>(null);
  const above = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState<Lit[]>([]);
  const [tick, setTick] = useState(0);
  const { reduced } = useShellMotion();
  const pane = () => holder.current?.parentElement ?? null;
  const guide = explained?.guide;
  const now = explained?.now;
  const was = explained?.was;

  useLayoutEffect(() => {
    const el = pane();
    if (el && guide) return whenMoved(el, holder.current, () => setTick((t) => t + 1));
  }, [guide]);

  // room for the names is kept from the start, so no line moves when one appears
  const labeled = !!guide && [...guide.steps, ...Object.values(guide.wrong)].some((s) => s.labels);
  useLayoutEffect(() => {
    const el = pane();
    if (!el || !labeled) return;
    el.dataset.labeled = "";
    return () => void delete el.dataset.labeled;
  }, [labeled]);

  // where every part is: only the ones in this pane come back with a place
  const q = explained?.q;
  const marksOnly = !!q && onlyMarksDiffer(q.answer_choices.map((c) => c.choice_text));
  useLayoutEffect(() => {
    const el = pane();
    // nothing is lit until the page has come to rest: a table still drawing itself in moves the words
    if (!el || !guide || !q || !tick) return setLit([]);
    setLit(
      Object.entries(guide.parts)
        .map(([id, part]): Lit => {
          if ("row" in part)
            return {
              id,
              host: null,
              cell: true,
              ranges: [],
              boxes: valueBoxes(el, q, part),
              at: cellOf(el, q, part),
              swatch: swatchOf(el, q, part),
            };
          const ranges = rangesOf(el, part, marksOnly);
          // a choice has a background of its own, so its light lies inside it
          const host = /^[A-D]$/.test(part.in)
            ? el.querySelector(`[data-ink-choice="${part.in}"] [data-choice-marks]`)
            : null;
          return { id, host, cell: false, ranges, boxes: linesOf(host ?? el, ranges) };
        })
        .filter((m) => m.boxes.length)
    );
  }, [guide, q, tick, now?.fill, marksOnly]);

  /** The table's cells this step is about, whether they are in sight or not: those that its words say first, then
   *  the new ones, and of those the last column. */
  const cellsOf = (el: HTMLElement): Element[] => {
    const tint = now?.tint ?? {};
    const cells = Object.keys(tint).flatMap((id) => {
      const part = guide?.parts[id];
      const cell = q && part && "row" in part ? cellOf(el, q, part) : null;
      return cell && part && "row" in part
        ? [{ cell, told: saysValue(now?.say ?? "", part.value), old: tint[id] === was?.[id] }]
        : [];
    });
    const column = (c: Element) => (c as HTMLTableCellElement).cellIndex;
    cells.sort((a, b) => +b.told - +a.told || +a.old - +b.old || column(b.cell) - column(a.cell));
    return cells.map((c) => c.cell);
  };

  // a table too wide for the page slides to the numbers this step is about (the last column of the new ones, since
  // the names of the rows stay in sight at the left). The columns its words name come after them, and are what it
  // goes to where no number is lit
  const ready = tick > 0;
  const slid = useRef<{ now?: typeof now; fit?: string }>({});
  useEffect(() => {
    const el = pane();
    if (!el || !ready || !guide || !q || !now) return;
    // once a step, so a student may then swipe away; and again where the table was fitted anew (a pane made
    // wider, a phone turned), which loses its place
    if (slid.current.now === now && slid.current.fit === fitOf(el)) return;
    const cells = cellsOf(el);
    letGo(el);
    slideTo([...cells, ...headingsSaid(el, now.say ?? "")], !reduced);
    slid.current = { now, fit: fitOf(el) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- what else it reads changes with the step
  }, [now, tick]);

  // a transition is read at the front of its own sentence, or the text without it
  useEffect(() => {
    const el = pane();
    const { front, without, comma } = now ?? {};
    const word = front?.word ?? without;
    if (!el || !above.current || !ready || !guide || !word) return;
    const start = front && guide.parts[front.at];
    const to = start && "words" in start ? rangesOf(el, start)[0] : undefined;
    if (front && !to) return;
    const moved = () => setTick((t) => t + 1);
    const back = moveWord(
      el,
      above.current,
      { word, to, lower: front?.lower, comma },
      { reduced, moved }
    );
    return () => {
      back();
      // the next step's lights were placed while the word was still away
      moved();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a step
  }, [now?.front, now?.without, now?.fill, ready]);

  // What is lit is brought into sight: first a number, then what decides, then what is new since the
  // step before. A page that holds its own explanation stays where the student is reading.
  const last = useRef(now);
  const touched = explained?.touched ?? false;
  useEffect(() => {
    if (last.current === now && !lit.length) return;
    last.current = now;
    const page = holder.current?.closest("[data-quiz-scroll]");
    if (!page || page.querySelector('[data-ink-block="explanation"]')) return;
    const el = pane();
    if (!el) return;
    const tint = now?.tint ?? {};
    // on a phone the passage and the choices are two panes of one page: a step about the figure is the business
    // of the pane that holds it, or the other one would take the page to its choice
    const partOf = (id: string) => guide?.parts[id];
    const values = Object.keys(tint).some((id) => "row" in (partOf(id) ?? {}));
    const draws = guide?.stages?.some((s) => s.stop === (explained?.stop ?? 0) - 1);
    if ((values || draws) && !el.querySelector(FIGURE) && page.querySelector(FIGURE)) return;
    const on = lit.filter((m) => tint[m.id]);
    const decides = <T extends { id: string }>(all: T[]) =>
      all.find((m) => tint[m.id] === "good" || tint[m.id] === "bad") ??
      all.find((m) => tint[m.id] !== was?.[m.id]) ??
      all[0];
    const o = el.getBoundingClientRect().top;
    const placeOf = (m: Lit): Span =>
      m.ranges[0]?.getBoundingClientRect() ?? {
        top: o + m.boxes[0].top,
        bottom: o + m.boxes[0].top + m.boxes[0].height,
      };
    // a cell counts also while its table has yet to slide to it: it has no light then, and the page would go to
    // a choice instead, with the whole table out of sight. A graph's own bars and points come with their light
    const cells = ready ? cellsOf(el).map((c): Span => c.getBoundingClientRect()) : [];
    const numbers = cells.length ? cells : on.filter((m) => m.cell).map(placeOf);
    const letters = Object.keys(guide?.parts ?? {}).flatMap((id) => {
      const part = partOf(id);
      return tint[id] && part && "in" in part && /^[A-D]$/.test(part.in)
        ? [{ id, in: part.in }]
        : [];
    });
    const choice = page.querySelector(`[data-ink-choice="${decides(letters)?.in}"]`);
    // the numbers or the drawing, and with them the choice they decide where there is room for both
    const and = choice ? [choice.getBoundingClientRect()] : [];
    const best = decides(on);
    const stage = touched ? el.querySelector("[data-stage]") : null;
    const wanted = numbers.length
      ? [...numbers, ...and]
      : stage && (draws || !best)
        ? // a step that draws on the figure, or lights nothing
          [stage.getBoundingClientRect(), ...and]
        : best
          ? [placeOf(best)]
          : [];
    const top = intoSight(page.getBoundingClientRect(), wanted);
    if (top) page.scrollBy?.({ top, behavior: reduced ? "auto" : "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when what is lit changes, not each redraw
  }, [now, touched, lit.length > 0]);

  const [gray, setGray] = useState<Range[]>([]);
  useEffect(() => {
    const names = now?.gray ?? [];
    setGray(
      names.length
        ? lit.filter((m) => names.includes(m.id)).flatMap((m) => m.ranges.map(withMarks))
        : []
    );
  }, [now, lit]);
  const css = useGray(gray, pane);

  const stroke = (m: Lit, tone: Tone, over: boolean) =>
    m.boxes.map(({ over: bar = false, ...b }, i) =>
      bar !== over ? null : (
        <motion.span
          key={`${m.id}-${tone}-${i}`}
          data-lit={m.id}
          data-tone={tone}
          className={bar ? styles.bar : m.cell ? styles.cell : styles.words}
          style={
            m.cell ? b : { left: b.left - 2, top: b.top, width: b.width + 4, height: b.height }
          }
          initial={reduced ? false : bar ? { scaleY: 0 } : m.cell ? { opacity: 0 } : { scaleX: 0 }}
          animate={{ opacity: 1, scaleX: 1, scaleY: 1 }}
          transition={{ duration: 0.3, delay: i * 0.05, ease: EASE }}
        />
      )
    );
  const on = lit.flatMap((m) => {
    const tone = now?.tint?.[m.id];
    return tone ? [{ m, tone }] : [];
  });
  // bars that are not lit step back, or one that is blue by itself would look lit
  const bars = on.some(({ m }) => m.boxes[0].over);
  useLayoutEffect(() => {
    const el = pane();
    if (!el || !bars) return;
    el.dataset.barsLit = "";
    return () => void delete el.dataset.barsLit;
  }, [bars]);
  // a column held beside the names of the rows covers what passes under it, the light too, so it is lit itself
  useLayoutEffect(() => {
    const held = on.flatMap(({ m, tone }) =>
      m.at instanceof HTMLElement && m.at.dataset.held !== undefined ? [{ cell: m.at, tone }] : []
    );
    for (const { cell, tone } of held) cell.dataset.heldTone = String(tone);
    return () => held.forEach(({ cell }) => delete cell.dataset.heldTone);
  });
  // the legend's square takes the color of its bars
  const squares = on.flatMap(({ m, tone }) => {
    const { swatch } = m;
    if (!swatch) return [];
    const same = on.filter((o) => o.m.swatch?.series === swatch.series);
    const tones = [...new Set(same.map((o) => o.tone))];
    if (same.find((o) => o.tone === tone)?.m !== m) return [];
    // lit in two colors, the square is shared by the two
    const width = swatch.box.width / tones.length;
    const left = swatch.box.left + width * tones.indexOf(tone);
    return [{ series: `${swatch.series} ${tone}`, tone, box: { ...swatch.box, left, width } }];
  });
  const tag = ({ key, text, left, top, foot, bad }: Name) => (
    <span
      key={key}
      className={styles.tag}
      data-bad={bad || undefined}
      data-foot={foot || undefined}
      // near the right edge the name moves left, so that it stays inside the pane
      style={{ top, left: `min(${left}px, 100% - ${text.length + 2}ch)` }}
    >
      {text}
    </span>
  );
  const fill = labeled && now?.labels?.blank ? blankBox(pane()) : null;
  const names: Name[] = lit.flatMap((m) => {
    const text = now?.labels?.[m.id];
    const { left, top, width } = m.boxes[0];
    // over a short word the name stands in the middle; over a phrase, where the phrase starts
    const over = text ? Math.min(0, (width - text.length * 7) / 2) : 0;
    return text
      ? [{ key: m.id, text, left: Math.max(0, left + over), top, bad: now?.tint?.[m.id] === "bad" }]
      : [];
  });
  if (fill)
    names.push({ ...fill, key: "blank", text: now!.labels!.blank, bad: explained?.stop === 0 });
  return (
    <div
      ref={holder}
      className={styles.holder}
      data-explanation-marks={on.length}
      aria-hidden={guide?.meanings.length ? undefined : "true"}
    >
      {css && <style>{css}</style>}
      <div className={styles.layer}>
        {on.filter(({ m }) => !m.host).map(({ m, tone }) => stroke(m, tone, false))}
      </div>
      {on
        .filter(({ m }) => m.host)
        .map(({ m, tone }) => createPortal(stroke(m, tone, false), m.host!, `${m.id}-${tone}`))}
      <div ref={above} className={`${styles.layer} ${styles.over}`}>
        {on.map(({ m, tone }) => stroke(m, tone, true))}
        {squares.map(({ series, box, tone }) => (
          <span key={series} data-tone={tone} className={styles.bar} style={box} />
        ))}
        {apart(names, pane()?.clientWidth ?? 0).map(tag)}
        {!!guide?.meanings.length && (
          <MeaningButtons pane={pane} meanings={guide.meanings} at={`${tick} ${now?.fill}`} />
        )}
      </div>
    </div>
  );
}

/** Where the blank stands, empty or filled. */
function blankBox(pane: HTMLElement | null): Pick<Box, "left" | "top"> | null {
  const blank = pane?.querySelector("[data-blank-fill], [data-blank]");
  if (!pane || !blank) return null;
  const o = pane.getBoundingClientRect();
  // words that run onto a second line are named where they start
  const b = blank.getClientRects()[0] ?? blank.getBoundingClientRect();
  // an empty blank is only its line, so its name goes where the top of a word on that line would be
  const top = blank.matches("[data-blank]")
    ? b.bottom - parseFloat(getComputedStyle(blank).fontSize)
    : b.top;
  return { left: b.left - o.left, top: top - o.top };
}
