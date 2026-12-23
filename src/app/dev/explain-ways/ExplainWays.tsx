"use client";
// Three explanations on the real quiz screen. The screen is the product's own (QuizShell); what is new is
// put into its passage, its question, its choices and its explanation through portals, so nothing a
// student uses today is touched until one of the three is picked.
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
import { Dock, Panel, Thread } from "./Beside";
import { LESSONS, type On } from "./content";
import { Board, InChoice, Passage } from "./OnQuestion";
import { useWay } from "./use-way";
import styles from "./ways.module.css";

type Hosts = {
  passage: HTMLElement | null;
  para: string;
  figure: HTMLElement;
  aside: HTMLElement;
  shell: HTMLElement;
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
      setHosts(null);
    };
  }, [ready, on]);
  return hosts;
}

const NAMES = { 1: "1. Guided", 2: "2. Conversation", 3: "3. On the page" } as const;

export default function ExplainWays({
  way: n,
  on,
  night,
}: {
  way: 1 | 2 | 3;
  on: On;
  night: boolean;
}) {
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
  const told = n === 3 ? [s.picked, s.correct] : [];
  return (
    <div data-way={n} data-step={way.step} data-on={on} className={styles.way}>
      {mounted && (
        <div className={`kp-shell ${portalFontVars}`}>
          <QuizShell
            mode={modeFor("skill", { hasTutor: false })}
            questions={questions}
            total={1}
            attemptKey={`explain-way-${n}-${on}`}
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
            createPortal(
              <Passage way={way} className={hosts.para} notes={n === 3} />,
              hosts.passage
            )}
          {on === "math" &&
            way.step > 0 &&
            createPortal(<Board way={way} tiles={n !== 3} />, hosts.figure)}
          {hosts.rows.map(({ letter, row, text }) => (
            <span key={letter} hidden>
              {createPortal(
                <InChoice way={way} letter={letter} always={told.includes(letter)} />,
                text
              )}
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
          {n === 1 && createPortal(<Panel way={way} />, hosts.aside)}
          {n === 2 && createPortal(<Thread way={way} />, hosts.aside)}
          {n === 3 && createPortal(<Dock way={way} />, hosts.shell)}
        </>
      )}
      <nav className={styles.switch} aria-label="Versions">
        {([1, 2, 3] as const).map((i) => (
          <Link key={i} href={`?way=${i}&q=${on}`} aria-current={i === n || undefined}>
            {NAMES[i]}
          </Link>
        ))}
        <i aria-hidden="true" />
        {(["reading", "math"] as const).map((k) => (
          <Link key={k} href={`?way=${n}&q=${k}`} aria-current={k === on || undefined}>
            {k === "math" ? "Math" : "Reading"}
          </Link>
        ))}
      </nav>
    </div>
  );
}
