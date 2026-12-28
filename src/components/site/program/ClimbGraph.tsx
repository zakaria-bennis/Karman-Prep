"use client";

// The nine weeks as the score graph a student has at home (founder, 2026-12-27: "more like an actual progress
// graph that we have on the website"). It is the portal's own graph (ProgressGraph.tsx) on the portal's glass,
// drawn on a made-up student who starts at `start` and ends on the score the guarantee names. It draws itself
// when it comes on screen, then points at each practice test in turn, resting on the last, until someone
// touches it. With less motion it stands finished.
import { useEffect, useMemo, useRef, useState } from "react";
import { Graph, niceMarks } from "@/app/dashboard/student/_portal/ProgressGraph";
import { predict, type Student } from "@/app/dashboard/student/_portal/progressData";
import { useStill } from "@/lib/painting/useStill";

/** How much of the gain each test shows: a quick start, a dip, a flat week, a late rise. Real ones are uneven. */
const SHAPE = [0, 0.13, 0.06, 0.25, 0.31, 0.5, 0.44, 0.69, 0.81, 1];
const tens = (n: number) => Math.round(n / 10) * 10;

export interface ClimbWords {
  score: string;
  /** "Practice test {n}" */
  test: string;
  /** "{n} points since the first class" */
  gained: string;
  first: string;
  goal: string;
}

export default function ClimbGraph({
  start,
  gain,
  weeks,
  end,
  words: w,
}: {
  start: number;
  gain: number;
  weeks: number;
  /** The program's last day (YYYY-MM-DD): the dates under the graph are the cohort's own weeks. */
  end: string;
  words: ClimbWords;
}) {
  const still = useStill();
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [seen, setSeen] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const { student, points, tests } = useMemo(() => {
    const exams = Array.from({ length: weeks + 1 }, (_, i) => ({
      day: i * 7,
      score: start + tens(gain * SHAPE[Math.round((i / weeks) * (SHAPE.length - 1))]),
    }));
    const s: Student = {
      label: w.score,
      days: weeks * 7,
      today: end,
      exams,
      now: start + gain,
      testIn: null,
      log: [],
    };
    return {
      student: s,
      points: predict(s).map((p) => ({ day: p.day, value: p.total })),
      tests: exams.map((e) => ({ day: e.day, value: e.score })),
    };
  }, [start, gain, weeks, end, w.score]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let on = false;
    const io = new IntersectionObserver(
      ([e]) => {
        on = e.isIntersecting;
        if (on) setSeen(true);
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    if (still) return () => io.disconnect();
    // the walk, a test at a time, once the line has drawn; then a long rest on the last one
    let n = -2;
    const t = setInterval(() => {
      if (touched.current || !on || document.hidden) return;
      n = n > weeks + 5 ? 0 : n + 1;
      setAt(n >= 0 && n < weeks ? n * 7 : null);
    }, 1000);
    return () => {
      io.disconnect();
      clearInterval(t);
    };
  }, [still, weeks]);

  const here = points[at ?? points.length - 1];
  const test = Math.floor(here.day / 7);
  const up = here.value - start;
  const take = () => {
    if (touched.current) return;
    touched.current = true;
    setAt(null);
  };
  return (
    <div className="kpw pgm-climb" ref={box}>
      <section
        className="kpw-glass kpw-score"
        aria-label={w.score}
        onPointerDown={take}
        onPointerEnter={(e) => e.pointerType === "mouse" && take()}
        onKeyDown={take}
      >
        <div className="kpw-head">
          <h2>{w.score}</h2>
          <p className="kpw-total num">{here.value}</p>
          <p className="kpw-ticker" data-way={up > 0 ? "up" : "flat"}>
            {up > 0 ? w.gained.replace("{n}", `+${up}`) : w.first}
          </p>
          <p className="pgm-test">{test ? w.test.replace("{n}", String(test)) : " "}</p>
        </div>
        <div className="kpw-graph">
          {(seen || still) && (
            <Graph
              student={student}
              from={0}
              points={points}
              ticks={niceMarks([...points.map((p) => p.value), start + gain], {
                least: 400,
                most: 1600,
                finest: 10,
              })}
              marked={tests}
              goal={{ value: start + gain, label: w.goal }}
              label={w.score}
              say={(i) => String(points[i].value)}
              at={at}
              setAt={setAt}
            />
          )}
        </div>
      </section>
    </div>
  );
}
