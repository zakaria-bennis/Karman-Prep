"use client";
// The explanation on the real quiz screen. The screen is the product's own (QuizShell); what is new is put
// into its passage, its question, its choices and its explanation through portals, so nothing a student
// uses today is touched until the founder says yes.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { sampleQuestion, sampleReview } from "../explanation-layouts/sample";
import { LESSONS, SAMPLES, type Lesson, type Sample } from "./content";
import { lightFigure } from "./light-figure";
import { MeaningProvider, Words } from "./Meaning";
import { Board, Passage } from "./OnQuestion";
import { Panel } from "./Panel";
import { TRANSITIONS, TRANSITION_WAYS, type TransitionWay } from "./transition-ways";
import { useWay } from "./use-way";
import styles from "./ways.module.css";

type Hosts = {
  shell: HTMLElement;
  passage: HTMLElement | null;
  para: string;
  figure: HTMLElement;
  aside: HTMLElement;
  rows: { letter: string; row: HTMLElement; text: HTMLElement }[];
};

const made = (tag: string, name: string) => {
  const el = document.createElement(tag);
  el.dataset.wayHost = name;
  return el;
};

function useHosts(passage: boolean): Hosts | null {
  const [hosts, setHosts] = useState<Hosts | null>(null);
  useEffect(() => {
    const added: HTMLElement[] = [];
    const timer = window.setInterval(() => {
      const shell = document.querySelector<HTMLElement>("[data-quiz-shell]");
      const section = shell?.querySelector<HTMLElement>('[data-ink-block="explanation"]');
      const group = shell?.querySelector<HTMLElement>('[role="radiogroup"]');
      const article = shell?.querySelector<HTMLElement>('[data-ink-block="passage"]') ?? null;
      if (!shell || !section || !group || (passage && !article)) return;
      window.clearInterval(timer);
      const put = (el: HTMLElement, into: (el: HTMLElement) => void) => {
        into(el);
        added.push(el);
        return el;
      };
      setHosts({
        shell,
        para: article?.querySelector("p")?.className ?? "",
        passage: article && put(made("div", "passage"), (el) => article.append(el)),
        figure: put(made("div", "figure"), (el) => group.before(el)),
        aside: put(made("div", "aside"), (el) => section.append(el)),
        rows: [...group.querySelectorAll<HTMLElement>("[data-ink-choice]")].map((row) => ({
          letter: row.dataset.inkChoice ?? "",
          row,
          text: put(made("span", "choice"), (el) =>
            row.querySelector("[data-choice-badge]")?.nextElementSibling?.append(el)
          ),
        })),
      });
    }, 60);
    return () => {
      window.clearInterval(timer);
      added.forEach((el) => el.remove());
    };
  }, [passage]);
  return hosts;
}

/** The explanation of one answered question, put onto the quiz screen. */
function Explained({
  lesson,
  picked,
  onAgain,
}: {
  lesson: Lesson;
  picked: string;
  onAgain?(): void;
}) {
  const hosts = useHosts(!!lesson.passage);
  const way = useWay(lesson, picked);
  const { now, bad, stop, letter, touched } = way;
  useEffect(() => {
    if (!hosts) return;
    const spec = lesson.sample.extra?.figure_spec as
      | { parts?: { id: string; values?: number[] }[] }
      | undefined;
    const values = Object.fromEntries((spec?.parts ?? []).map((p) => [p.id, p.values ?? []]));
    return lightFigure(hosts.shell, { bars: now.bars, rows: now.rows, bad, values });
  }, [hosts, lesson, now, bad]);
  // what was tapped comes into view: on a phone the panel covers half of the question
  useEffect(() => {
    if (!hosts || (!touched && !now.beside && !now.figure && now.figure !== 0)) return;
    const frame = requestAnimationFrame(() => {
      const beside = hosts.shell.querySelector("[data-beside]");
      const part =
        beside ??
        hosts.shell.querySelector("[data-way-light]:not([data-way-light='off'])") ??
        hosts.shell.querySelector("[data-state='good'], [data-state='bad']") ??
        (now.figure === undefined ? null : hosts.figure.firstElementChild);
      part?.scrollIntoView({
        // the two sentences are read together, so the second only just comes in under the first
        block: beside ? "nearest" : "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [hosts, now, stop, letter, touched]);
  if (!hosts) return null;
  return (
    <MeaningProvider words={lesson.meanings}>
      {hosts.passage && createPortal(<Passage way={way} className={hosts.para} />, hosts.passage)}
      {now.figure !== undefined && createPortal(<Board way={way} />, hosts.figure)}
      {hosts.rows.map(({ letter: l, row, text }, i) => (
        <span key={l} hidden>
          {lesson.meanings && createPortal(<Words>{lesson.sample.choices[i]}</Words>, text)}
          {lesson.jobs &&
            createPortal(
              <span
                className={styles.job}
                data-state={
                  bad && l === letter
                    ? "bad"
                    : stop === lesson.stops.length && l === lesson.sample.correct
                      ? "good"
                      : "gray"
                }
              >
                {lesson.jobs[l]}
              </span>,
              row
            )}
          {createPortal(
            <button
              type="button"
              className={styles.tapper}
              aria-label={`About choice ${l}`}
              onClick={() => way.about(l)}
            />,
            row
          )}
        </span>
      ))}
      {createPortal(<Panel way={way} onAgain={onAgain} />, hosts.aside)}
    </MeaningProvider>
  );
}

export default function ExplainWays({
  of,
  night,
  right,
  transition,
}: {
  of: Sample;
  night: boolean;
  right: boolean;
  transition: TransitionWay;
}) {
  useMode(night);
  const mounted = useMounted();
  const first = of === "transition" ? TRANSITIONS[transition] : LESSONS[of];
  const lessons = useMemo(() => (first.twin ? [first, first.twin] : [first]), [first]);
  const [index, setIndex] = useState(0);
  // the first one is already answered; the one after it is the student's to answer
  const [answers, setAnswers] = useState<Record<number, string>>({
    0: right ? first.sample.correct : first.sample.picked,
  });
  const lesson = lessons[index];
  const picked = answers[index];
  const questions = useMemo(
    () => lessons.map((l, i) => sampleQuestion(`way-${of}-${i}`, l.sample)),
    [lessons, of]
  );
  const reviews = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(answers).map(([i, letter]) => {
          const { sample } = lessons[Number(i)];
          const ok = letter === sample.correct;
          return [
            questions[Number(i)].id,
            sampleReview({ ...sample, picked: letter }, { parts: false, right: ok }),
          ];
        })
      ),
    [answers, lessons, questions]
  );
  const query = (q: Sample, r = right, n = night) =>
    `?q=${q}&t=${transition}${r ? "&right=1" : ""}${n ? "" : "&night=0"}`;
  return (
    <div className={styles.way} data-explained={picked ? "" : undefined} data-of={of}>
      {mounted && (
        <div className={`kp-shell ${portalFontVars}`}>
          <QuizShell
            mode={modeFor("skill", { hasTutor: false })}
            questions={questions}
            total={lessons.length}
            attemptKey={`explain-way-${of}`}
            index={index}
            section={lesson.sample.title}
            reviews={reviews}
            hasCalculator={lesson.sample.subject === "math"}
            onNavigate={setIndex}
            onExit={() => {}}
            onSubmit={(_, answer) => setAnswers((a) => ({ ...a, [index]: answer }))}
            onFinish={() => {}}
          />
        </div>
      )}
      {mounted && picked && (
        <Explained
          key={index}
          lesson={lesson}
          picked={picked}
          onAgain={index + 1 < lessons.length ? () => setIndex(index + 1) : undefined}
        />
      )}
      <nav className={styles.switch} aria-label="Samples">
        {SAMPLES.map((k) => (
          <Link key={k} href={query(k)} aria-current={k === of || undefined}>
            {LESSONS[k].name}
          </Link>
        ))}
        <i />
        {of === "transition" &&
          TRANSITION_WAYS.map((t) => (
            <Link
              key={t}
              href={query(of).replace(/t=./, `t=${t}`)}
              aria-current={t === transition || undefined}
            >
              Version {t}
            </Link>
          ))}
        <Link href={query(of, !right)}>{right ? "Show wrong" : "Show right"}</Link>
        <Link href={query(of, right, !night)}>{night ? "Light" : "Dark"}</Link>
      </nav>
    </div>
  );
}
