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
import { LESSONS, SAMPLES, type Sample } from "./content";
import { lightFigure } from "./light-figure";
import { MeaningProvider, Words } from "./Meaning";
import { Board, Passage, Pieces } from "./OnQuestion";
import { Panel } from "./Panel";
import type { Lesson } from "./types";
import { useWay } from "./use-way";
import styles from "./ways.module.css";

type Hosts = {
  shell: HTMLElement;
  passage: HTMLElement | null;
  second: HTMLElement | null;
  para: string;
  figure: HTMLElement;
  /** Where the question stands: in one place, or its setup beside the choices and then what it asks. */
  stems: HTMLElement[];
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
      const stems = [
        ...(shell?.querySelectorAll<HTMLElement>(
          '[data-ink-block="lead"], [data-ink-block="stem"]'
        ) ?? []),
      ];
      const article =
        shell?.querySelector<HTMLElement>(
          '[data-ink-block="passage"], [data-ink-block="passage-a"]'
        ) ?? null;
      const other = shell?.querySelector<HTMLElement>('[data-ink-block="passage-b"]') ?? null;
      if (!shell || !section || !group || !stems.length || (passage && !article)) return;
      window.clearInterval(timer);
      const put = (el: HTMLElement, into: (el: HTMLElement) => void) => {
        into(el);
        added.push(el);
        return el;
      };
      setHosts({
        shell,
        // the last paragraph: the first can be the "Text 1" over it
        para: [...(article?.querySelectorAll("p") ?? [])].at(-1)?.className ?? "",
        passage: article && put(made("div", "passage"), (el) => article.append(el)),
        second: other && put(made("div", "passage"), (el) => other.append(el)),
        figure: put(made("div", "figure"), (el) => group.before(el)),
        stems: stems.map((stem) => put(made("span", "stem"), (el) => stem.append(el))),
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
    return lightFigure(hosts.shell, {
      bars: now.bars,
      rows: now.rows,
      cells: now.cells,
      bad,
      values,
    });
  }, [hosts, lesson, now, bad]);
  // a choice that has been ruled out is crossed out where it stands
  useEffect(() => {
    const before = lesson.stops[stop - 2]?.out;
    hosts?.rows.forEach(({ letter: l, row }) => {
      if (!now.out?.includes(l)) row.removeAttribute("data-way-out");
      else row.setAttribute("data-way-out", before?.includes(l) ? "before" : "now");
    });
  }, [hosts, lesson, now, stop]);
  // what was tapped comes into view: on a phone the panel covers half of the question
  useEffect(() => {
    if (!hosts || (!touched && !lesson.stem && !now.figure && now.figure !== 0)) return;
    const frame = requestAnimationFrame(() => {
      const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      const part =
        hosts.shell.querySelector("[data-way-light]:not([data-way-light='off'])") ??
        hosts.shell.querySelector("[data-way-cell]") ??
        hosts.shell.querySelector("[data-state='good'], [data-state='bad']") ??
        hosts.shell.querySelector("[data-new]") ??
        (now.figure === undefined ? null : hosts.figure.firstElementChild);
      part?.scrollIntoView({ block: "center", behavior });
      // beside the text, the choices have a pane of their own: the one ruled out now comes into it
      if (lesson.choices && matchMedia("(min-width: 1024px)").matches)
        hosts.rows
          .find(({ letter: l, row }) =>
            stop === lesson.stops.length
              ? l === lesson.sample.correct
              : row.dataset.wayOut === "now"
          )
          ?.row.scrollIntoView({ block: "nearest", behavior });
    });
    return () => cancelAnimationFrame(frame);
  }, [hosts, lesson, now, stop, letter, touched]);
  if (!hosts) return null;
  return (
    <MeaningProvider words={lesson.meanings}>
      {hosts.passage &&
        createPortal(
          <Passage way={way} of={lesson.passage ?? []} className={hosts.para} />,
          hosts.passage
        )}
      {hosts.second &&
        createPortal(
          <Passage way={way} of={lesson.second ?? []} className={hosts.para} />,
          hosts.second
        )}
      {lesson.stem &&
        hosts.stems.map((stem, i, { length }) =>
          createPortal(
            <span data-rich>
              {i === 0 && <Pieces way={way} pieces={lesson.stem ?? []} />}
              {i === length - 1 && <Pieces way={way} pieces={lesson.ask ?? []} />}
            </span>,
            stem
          )
        )}
      {now.figure !== undefined && createPortal(<Board way={way} />, hosts.figure)}
      {hosts.rows.map(({ letter: l, row, text }, i) => (
        <span key={l} hidden>
          {lesson.choices &&
            createPortal(
              <span data-rich>
                <Pieces way={way} pieces={lesson.choices[l]} />
              </span>,
              text
            )}
          {lesson.meanings && createPortal(<Words>{lesson.sample.choices[i]}</Words>, text)}
          {lesson.classes &&
            createPortal(
              <span className={styles.kind} data-bad={(bad && l === letter) || undefined}>
                {now.classes?.[l] ?? lesson.classes[l]}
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
}: {
  of: Sample;
  night: boolean;
  right: boolean;
}) {
  useMode(night);
  const mounted = useMounted();
  const first = LESSONS[of];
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
    `?q=${q}${r ? "&right=1" : ""}${n ? "" : "&night=0"}`;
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
        <Link href={query(of, !right)}>{right ? "Show wrong" : "Show right"}</Link>
        <Link href={query(of, right, !night)}>{night ? "Light" : "Dark"}</Link>
      </nav>
    </div>
  );
}
