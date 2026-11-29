"use client";
// The end of a full-length exam (founder: exams are "very important and special"; laid out again
// 2026-11-28). The pane is dark space glass with thin gold whispers drawn in it. At the top left the
// score, rising to its total, how it moved since the last exam, and first of all what went well; at the
// top right the Reinforce skills, the three whose misses cost the most points, with See all. Then the
// two section scores, and what to do next, the goal, the colleges in reach and one plan (ExamNext.tsx).
// Cards are flat tinted glass: no outline, stripe or glow on any edge (founder, 2026-11-28).
import Link from "next/link";
import { useEffect, useState } from "react";
import { Go } from "@/components/quiz-flows/FlowStage";
import { prefersStill } from "@/lib/painting/motion";
import type { ExamResult, SectionSummary } from "@/lib/exams/result";
import { examName } from "@/lib/exams/placement";
import { ExamNext, type ExamStudent } from "./ExamNext";
import s from "./exam.module.css";
import e from "./ending.module.css";

// the number climbs for this long; the cards come in under it meanwhile, so the page is never half empty
const REVEAL_MS = 1500;

function useRise(target: number) {
  const [value, setValue] = useState(400);
  useEffect(() => {
    if (prefersStill()) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / REVEAL_MS);
      const eased = 1 - Math.pow(1 - t, 4);
      setValue(Math.round((400 + (target - 400) * eased) / 10) * 10);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

function Section({ name, data, delay }: { name: string; data: SectionSummary; delay: number }) {
  return (
    <div className={`${s.section} ${s.rise}`} style={{ animationDelay: `${delay}ms` }}>
      <div className={s.sectionTop}>
        <strong>{name}</strong>
        <span className={s.sectionScore}>{data.score}</span>
      </div>
      <div className={`${s.bar} ${e.pop}`} aria-hidden="true">
        <i
          style={{ "--w": Math.max(4, ((data.score - 200) / 600) * 100) } as React.CSSProperties}
        />
      </div>
      <ul className={s.domains}>
        {data.domains.map((d) => (
          <li key={d.id} className={s.domain}>
            <span>{d.name}</span>
            <span data-sev={d.right / d.total >= 0.75 ? "good" : severity(1.3 - d.right / d.total)}>
              {d.right} of {d.total}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** How badly something went, from its share of the worst: a red, an orange or a yellow tint. */
const severity = (share: number) => (share >= 0.8 ? "high" : share >= 0.5 ? "mid" : "low");

/** The domain answered best, to open on what went well. Null when nothing went well enough to say. */
function strongest(result: ExamResult) {
  const best = [...result.reading.domains, ...result.math.domains]
    .filter((d) => d.total > 0)
    .sort((a, b) => b.right / b.total - a.right / a.total || b.total - a.total)[0];
  return best && best.right / best.total >= 0.5 ? best : null;
}

export function ExamEnding({ result, student }: { result: ExamResult; student: ExamStudent }) {
  const shown = useRise(result.total);
  const gain = result.improvement;
  const [all, setAll] = useState(false);
  const best = strongest(result);
  return (
    <section className={`${s.pane} ${e.special}`} aria-labelledby="score">
      {/* gold whispers and swirls: thin lines that flow, never blobs */}
      <svg className={e.gold} viewBox="0 0 1000 1600" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-40 150 C 180 60, 330 250, 560 150 S 900 60, 1060 190" />
        <path d="M-40 520 C 220 600, 380 420, 610 520 S 880 640, 1060 500" />
        <path d="M-40 980 C 160 900, 420 1080, 640 960 S 900 880, 1060 1010" />
        <path d="M-40 1390 C 240 1470, 400 1300, 660 1400 S 920 1480, 1060 1360" />
        <path d="M800 260 c 60 -70, 170 -20, 140 60 c -24 64, -120 60, -124 0 c -4 -44, 60 -60, 84 -24" />
        <path d="M130 1180 c 50 -60, 150 -16, 124 54 c -22 56, -106 52, -110 0 c -4 -38, 52 -52, 74 -20" />
      </svg>
      <div className={e.top}>
        <div className={e.mine}>
          <h1 id="score" className={s.label}>
            {examName(result.form)}
          </h1>
          <p className={e.number} aria-live="polite" aria-label={`Your score: ${result.total}`}>
            {shown}
          </p>
          {gain !== null && (
            <p className={`${s.change} ${gain > 0 ? s.up : ""}`}>
              {gain > 0
                ? `Up ${gain} since your last exam`
                : gain === 0
                  ? "Same as your last exam"
                  : `Down ${-gain} since your last exam`}
            </p>
          )}
          {best && (
            <p className={`${e.good} ${s.rise}`} style={{ animationDelay: `${REVEAL_MS}ms` }}>
              <b>What went well</b>
              <span>
                {best.name}: {best.right} of {best.total}
              </span>
              <small>
                {best.right === best.total
                  ? "Perfect. Keep it there."
                  : `${best.total - best.right} more and it is perfect.`}
              </small>
            </p>
          )}
        </div>

        {result.reinforce.length > 0 && (
          <div className={`${s.block} ${s.rise}`} style={{ animationDelay: "350ms" }}>
            <h2 className={s.label}>Reinforce</h2>
            <ul className={s.steps}>
              {(all ? result.reinforce : result.reinforce.slice(0, 3)).map((skill) => (
                <li key={skill.skillId}>
                  <Link
                    className={s.step}
                    data-sev={severity(skill.points / (result.reinforce[0]?.points || 1))}
                    href={`/dashboard/student?page=library&skill=${encodeURIComponent(skill.skillId)}`}
                  >
                    <span className={s.stepName}>{skill.name}</span>
                    <span className={s.windowNote}>
                      {skill.points} points, {skill.missed} missed of {skill.total}
                    </span>
                    <span className={s.stepGo}>Reinforce</span>
                  </Link>
                </li>
              ))}
            </ul>
            {result.reinforce.length > 3 && (
              <button type="button" className={s.quiet} onClick={() => setAll(!all)}>
                {all ? "Show 3" : `See all ${result.reinforce.length}`}
              </button>
            )}
          </div>
        )}
      </div>

      <div className={s.sections}>
        <Section name="Reading and Writing" data={result.reading} delay={550} />
        <Section name="Math" data={result.math} delay={550} />
      </div>

      <ExamNext result={result} student={student} />

      <div className={`${s.actions} ${s.rise}`} style={{ animationDelay: "1100ms" }}>
        <Go href="/dashboard/student?page=library">Practice in the Library</Go>
        <Link className={s.quiet} href="/dashboard/student?page=progress">
          See your progress
        </Link>
        {/* a Free student has had their one exam: the list of the others is not offered here */}
        {student.free ? null : (
          <Link className={s.quiet} href="/learn/tests">
            All exams
          </Link>
        )}
      </div>
    </section>
  );
}
