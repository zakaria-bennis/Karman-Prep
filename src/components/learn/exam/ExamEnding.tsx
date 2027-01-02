"use client";
// The end of a full-length exam (founder: exams are "very important and special"; laid out again
// 2026-11-28). The pane is dark space glass with thin gold whispers drawn in it. At the top left the
// score, rising to its total, how it moved since the last exam, and first of all what went well; at the
// top right the three skills whose misses cost the most points, with See all, and the page's one main
// button under them, which brings those questions back (ExamFix.tsx; founder, 2026-12-24). Then the
// two section scores, and what to do next, the goal, the colleges in reach and one plan (ExamNext.tsx).
// Cards are flat tinted glass: no outline, stripe or glow on any edge (founder, 2026-11-28). The skills'
// rows are mirrored glass with only their number colored (Mirror.tsx; his pick, 2026-12-25).
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { onStill, prefersStill } from "@/lib/painting/motion";
import type { ExamResult, SectionSummary } from "@/lib/exams/result";
import { examName } from "@/lib/exams/placement";
import { MODULE_INFO, MODULE_ORDER } from "@/lib/exams/plan";
import { Steady } from "../Steady";
import { ExamFix } from "./ExamFix";
import { ExamNext, type ExamStudent } from "./ExamNext";
import { Cost, Mirror } from "./Mirror";
import s from "./exam.module.css";
import e from "./ending.module.css";

// the number climbs for this long, and lands hard; the cards come in under it meanwhile
const REVEAL_MS = 2600;
// a new number this often, not on every frame: three digits changing sixty times a second was a flicker, not a climb
const TURN_MS = 50;
const QUESTIONS = MODULE_ORDER.reduce((sum, key) => sum + MODULE_INFO[key].size, 0);

/** The score flicks upward from 400, faster as it goes, and stops dead on the real number
 *  (founder, 2026-11-28: "it just slams and stops"). `landed` turns true at that moment. Not `play`ed, it is there at once. */
export function useRise(target: number, play = true) {
  const [state, setState] = useState({ value: play ? 400 : target, landed: false, rising: play });
  // it climbs once: a result put right later (answers of a second device) only changes its number
  const climbed = useRef(false);
  useEffect(() => {
    if (!play || climbed.current || prefersStill()) {
      setState({ value: target, landed: false, rising: false });
      return;
    }
    let frame = 0;
    const start = performance.now();
    let turned = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / REVEAL_MS);
      if (t < 1 && now - turned < TURN_MS) {
        frame = requestAnimationFrame(step);
        return;
      }
      turned = now;
      // it never slows down: still moving fast when it hits the number
      const eased = t * (0.55 + 0.45 * t);
      if (t < 1) {
        setState({
          value: Math.round((400 + (target - 400) * eased) / 10) * 10,
          landed: false,
          rising: true,
        });
        frame = requestAnimationFrame(step);
      } else {
        climbed.current = true;
        setState({ value: target, landed: true, rising: false });
      }
    };
    frame = requestAnimationFrame(step);
    const off = onStill(() => {
      cancelAnimationFrame(frame);
      setState({ value: target, landed: false, rising: false });
    });
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [target, play]);
  return state;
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
      {/* said only here and only to those who got it, never during the exam (founder, 2026-12-29) */}
      {data.route === "harder" && (
        <p className={s.note}>You got the harder second half in {name}.</p>
      )}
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

/** How badly something went, from its share of the worst: red, orange or yellow. */
const severity = (share: number) => (share >= 0.8 ? "high" : share >= 0.5 ? "mid" : "low");

export function ExamEnding({
  result,
  student,
  left,
  justEnded,
  onFix,
}: {
  result: ExamResult;
  student: ExamStudent;
  /** How many of its missed questions are still to put right; null when that could not be read. */
  left: number | null;
  /** The exam ended on this page. Opened again later the score stands there, with no wrong numbers on the way. */
  justEnded: boolean;
  onFix: (from: Element) => void;
}) {
  const { value: shown, landed, rising } = useRise(result.total, justEnded);
  // trial questions are asked and never scored, so the two sections count fewer than were asked
  const counted = [result.reading, result.math]
    .flatMap((part) => part.domains)
    .reduce((sum, d) => sum + d.total, 0);
  const trial = QUESTIONS - counted;
  const gain = result.improvement;
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const showAll = () => {
    // the button moves a long way down the page: the keyboard goes to the first skill it brought
    if (!all) requestAnimationFrame(() => list.current?.querySelectorAll("a")[3]?.focus());
    setAll(!all);
  };
  // the result sits under a settled sky: full night in dark mode, full day in light (founder,
  // 2026-11-28), whatever hour the landscape had reached
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-kp-settled", "");
    return () => root.removeAttribute("data-kp-settled");
  }, []);
  return (
    <section className={`${s.pane} ${e.special}`} aria-labelledby="score">
      <div className={e.top}>
        <div className={e.mine}>
          <h1 id="score" className={s.label}>
            {examName(result.form)}
          </h1>
          <p
            className={e.number}
            data-state={landed ? "landed" : shown < result.total ? "climbing" : undefined}
            aria-live="polite"
            aria-label={`Your score: ${result.total}`}
          >
            <Steady widest={result.total}>{shown}</Steady>
          </p>
          {gain !== null && (
            <p
              className={`${s.change} ${e.since} ${gain > 0 ? s.up : ""}`}
              data-wait={rising || undefined}
              data-landed={landed || undefined}
            >
              {gain > 0
                ? `Up ${gain} since your last exam`
                : gain === 0
                  ? "Same as your last exam"
                  : `Down ${-gain} since your last exam`}
            </p>
          )}
        </div>

        {result.reinforce.length > 0 && (
          <div className={`${s.block} ${s.rise}`} style={{ animationDelay: "350ms" }}>
            <h2 className={s.label}>What cost you the most points</h2>
            <ul className={s.steps} ref={list}>
              {(all ? result.reinforce : result.reinforce.slice(0, 3)).map((skill, i) => (
                <li key={skill.skillId}>
                  <Link
                    className={`${s.step} ${e.glass}`}
                    data-sev={severity(skill.points / (result.reinforce[0]?.points || 1))}
                    href={`/dashboard/student?page=library&skill=${encodeURIComponent(skill.skillId)}`}
                  >
                    <Mirror />
                    <span className={e.what}>
                      <span className={s.stepName}>{skill.name}</span>
                      <span className={s.note}>
                        {skill.missed} missed of {skill.total}
                      </span>
                    </span>
                    {/* near 800 fewer tens may be lost than skills missed: such a skill shows only what was missed */}
                    {skill.points > 0 && (
                      <Cost n={skill.points} unit="points" wait={i < 3 ? 450 + i * 120 : 0} />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            {/* Free's questions used up: a review asks some, so it is not offered (as in the Mistake Log) */}
            {(left === 0 || !student.out) && <ExamFix left={left} onFix={onFix} />}
            {result.reinforce.length > 3 && (
              <button type="button" className={s.quiet} onClick={showAll}>
                {all ? "Show 3" : `See all ${result.reinforce.length}`}
              </button>
            )}
          </div>
        )}
        {!!result.held?.length && (
          <div className={`${s.block} ${s.rise}`} style={{ animationDelay: "450ms" }}>
            <h2 className={s.label}>Right this time</h2>
            <ul className={s.steps}>
              {result.held.map((skill) => (
                <li key={skill.skillId} className={s.step}>
                  <span className={s.stepName}>{skill.name}</span>
                  <span className={s.note}>{`${skill.total} of ${skill.total}`}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className={s.sections}>
        <Section name="Reading and Writing" data={result.reading} delay={550} />
        <Section name="Math" data={result.math} delay={550} />
      </div>
      {counted > 0 && trial > 0 && (
        <p className={e.trial}>
          {trial} of the {QUESTIONS} questions are trial questions, and they never count toward your
          score.
        </p>
      )}

      <ExamNext result={result} student={student} />

      <div className={`${s.actions} ${s.rise}`} style={{ animationDelay: "1100ms" }}>
        {/* quiet, so nothing here competes with the plan's own button (founder, 2026-11-28) */}
        <Link className={s.quiet} href="/dashboard/student?page=library">
          Practice in the Library
        </Link>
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
