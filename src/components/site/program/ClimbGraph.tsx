"use client";

// The nine weeks as the score graph a student has at home (founder, 2026-12-27: "more like an actual progress
// graph that we have on the website"). It is the portal's own graph (ProgressGraph.tsx) on the portal's glass,
// drawn on a made-up student (lib/marketing/climb.ts), over the score we guarantee from that start. It draws itself
// when it comes on screen, then points at each practice test in turn, with what the next class teaches and the tool
// that showed it, resting on the last, until someone touches it. With less motion it stands finished.
import { useEffect, useMemo, useRef, useState } from "react";
import { Graph, niceMarks } from "@/app/dashboard/student/_portal/ProgressGraph";
import { predict, type Student } from "@/app/dashboard/student/_portal/progressData";
import { useStill } from "@/lib/painting/useStill";

export interface ClimbWords {
  score: string;
  /** "Practice test {n}" */
  test: string;
  /** "Next class: {what}", what each test's next class teaches and which tool showed it, and the last test's line */
  next: string;
  classes: string[];
  last: string;
  /** "{n} points since the first class" */
  gained: string;
  first: string;
  goal: string;
}

export default function ClimbGraph({
  scores,
  guaranteed,
  end,
  words: w,
}: {
  /** The start, then a score for each week's test. */
  scores: readonly number[];
  guaranteed: number;
  /** The program's last day (YYYY-MM-DD): the dates under the graph are the cohort's own weeks. */
  end: string;
  words: ClimbWords;
}) {
  const still = useStill();
  const start = scores[0];
  const weeks = scores.length - 1;
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [seen, setSeen] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const { student, points, tests } = useMemo(() => {
    const exams = scores.map((score, i) => ({ day: i * 7, score }));
    const s: Student = {
      label: w.score,
      days: weeks * 7,
      today: end,
      exams,
      now: scores[weeks],
      testIn: null,
      log: [],
    };
    return {
      student: s,
      points: predict(s).map((p) => ({ day: p.day, value: p.total })),
      tests: exams.map((e) => ({ day: e.day, value: e.score })),
    };
  }, [scores, weeks, end, w.score]);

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
    if (still) {
      // with less motion it stands finished at once. Set here, not while drawing: the server cannot know, and a
      // graph only the browser drew made React throw the page's first drawing away
      setSeen(true);
      return () => io.disconnect();
    }
    // the walk, a test at a time, once the line has drawn; then a long rest on the last one
    let n = -1;
    const t = setInterval(() => {
      if (touched.current || !on || document.hidden) return;
      n = n > weeks + 3 ? 1 : n + 1;
      setAt(n > 0 && n < weeks ? n * 7 : null);
    }, 2200);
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
          <p className="pgm-test">
            <span>{test ? w.test.replace("{n}", String(test)) : " "}</span>
            <span>
              {test === weeks
                ? w.last
                : test
                  ? w.next.replace("{what}", w.classes[test - 1] ?? "")
                  : " "}
            </span>
          </p>
        </div>
        <div className="kpw-graph">
          {seen && (
            <Graph
              student={student}
              from={0}
              points={points}
              ticks={niceMarks([...points.map((p) => p.value), guaranteed], {
                least: 400,
                most: 1600,
                finest: 10,
              })}
              marked={tests}
              goal={{ value: guaranteed, label: w.goal }}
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
