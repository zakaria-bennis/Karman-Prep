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
import { LESSONS, type On } from "./content";
import { Board, InChoice, Passage } from "./OnQuestion";
import { Panel } from "./Panel";
import { useWay } from "./use-way";
import styles from "./ways.module.css";

type Hosts = {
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

function useHosts(ready: boolean, on: On): Hosts | null {
  const [hosts, setHosts] = useState<Hosts | null>(null);
  useEffect(() => {
    if (!ready) return;
    const added: HTMLElement[] = [];
    const timer = window.setInterval(() => {
      const shell = document.querySelector<HTMLElement>("[data-quiz-shell]");
      const section = shell?.querySelector<HTMLElement>('[data-ink-block="explanation"]');
      const group = shell?.querySelector<HTMLElement>('[role="radiogroup"]');
      const article = shell?.querySelector<HTMLElement>('[data-ink-block="passage"]') ?? null;
      if (!shell || !section || !group || (on === "reading" && !article)) return;
      window.clearInterval(timer);
      const put = (el: HTMLElement, into: (el: HTMLElement) => void) => {
        into(el);
        added.push(el);
        return el;
      };
      setHosts({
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
      setHosts(null);
    };
  }, [ready, on]);
  return hosts;
}

export default function ExplainWays({ on, night }: { on: On; night: boolean }) {
  useMode(night);
  const mounted = useMounted();
  const s = LESSONS[on].sample;
  const questions = useMemo(() => [sampleQuestion(`way-${on}`, s)], [on, s]);
  const reviews = useMemo(
    () => ({ [questions[0].id]: sampleReview(s, { parts: false, right: false }) }),
    [questions, s]
  );
  const hosts = useHosts(mounted, on);
  const way = useWay(on);
  // what the step is about comes into view: on a phone the panel covers half the question
  const { step } = way;
  useEffect(() => {
    // the solved figure is part of the solution, so on a phone it is in view from the start
    const figure = on === "math" && step === 0 && matchMedia("(max-width: 700px)").matches;
    if (!hosts || step === 3 || (step === 0 && !figure)) return;
    const part =
      on === "math"
        ? hosts.figure.firstElementChild
        : step === 1
          ? hosts.passage
          : hosts.rows.find((r) => r.letter === LESSONS.reading.yours.letter)?.row;
    const frame = requestAnimationFrame(() =>
      part?.scrollIntoView({
        block: on === "math" ? "center" : step === 1 ? "start" : "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      })
    );
    return () => cancelAnimationFrame(frame);
  }, [hosts, on, step]);
  const light = night ? "" : "&night=0";
  return (
    <div data-step={way.step} data-on={on} className={styles.way}>
      {mounted && (
        <div className={`kp-shell ${portalFontVars}`}>
          <QuizShell
            mode={modeFor("skill", { hasTutor: false })}
            questions={questions}
            total={1}
            attemptKey={`explain-way-${on}`}
            index={0}
            section={s.title}
            reviews={reviews}
            hasCalculator={on === "math"}
            onNavigate={() => {}}
            onExit={() => {}}
            onSubmit={() => {}}
            onFinish={() => {}}
          />
        </div>
      )}
      {hosts && (
        <>
          {hosts.passage &&
            createPortal(<Passage way={way} className={hosts.para} />, hosts.passage)}
          {on === "math" && createPortal(<Board way={way} />, hosts.figure)}
          {hosts.rows.map(({ letter, row, text }) => (
            <span key={letter} hidden>
              {createPortal(<InChoice way={way} letter={letter} />, text)}
              {createPortal(
                <button
                  type="button"
                  className={styles.tapper}
                  aria-label={`About choice ${letter}`}
                  aria-expanded={way.opened.includes(letter)}
                  onClick={() => way.tapChoice(letter)}
                />,
                row
              )}
            </span>
          ))}
          {createPortal(<Panel way={way} />, hosts.aside)}
        </>
      )}
      <nav className={styles.switch} aria-label="Samples">
        {(["reading", "math"] as const).map((k) => (
          <Link key={k} href={`?q=${k}${light}`} aria-current={k === on || undefined}>
            {k === "math" ? "Math" : "Reading"}
          </Link>
        ))}
        <Link href={`?q=${on}${night ? "&night=0" : ""}`}>{night ? "Light" : "Dark"}</Link>
      </nav>
    </div>
  );
}
