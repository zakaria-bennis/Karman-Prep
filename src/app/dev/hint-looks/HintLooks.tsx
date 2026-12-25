"use client";

import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import shell from "@/components/learn/quiz-shell/quiz-shell.module.css";
import { modeFor } from "@/lib/quiz/mode";
import { useKeptMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { sampleQuestion } from "../explanation-layouts/sample";
import { LAYOUT_SAMPLES } from "../explanation-layouts/samples";
import styles from "./looks.module.css";

// Three ways to show three hints (founder's pick first, then the real thing): ?look=under|words|side
export type Look = "under" | "words" | "side";

const HINTS = [
  {
    say: "Last week you picked a word that fit the topic but not the sentence. Read the words after the colon before you look at the choices.",
    light: [":"],
  },
  {
    say: "The words after the colon tell you how well the method works.",
    light: ["the ant rarely misses its nest by more than a few inches"],
  },
  {
    say: "Fill the blank with your own word for a method that almost never misses. Then find the choice closest to your word.",
    light: ["remarkably", "the ant rarely misses its nest by more than a few inches"],
  },
];

const questions = [{ ...sampleQuestion("word", LAYOUT_SAMPLES.word), hint: HINTS[0].say }];
const NONE = {};

type Box = { left: number; top: number; width: number; height: number };

/** Where words stand in the passage, a box for each line they run over. */
function boxes(root: Element, words: string[]): Box[] {
  const from = root.getBoundingClientRect();
  const all: Box[] = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode as Text;
    if (node.parentElement?.closest(`.${styles.said}`)) continue;
    for (const w of words) {
      const at = node.data.indexOf(w);
      if (at < 0) continue;
      const r = new Range();
      r.setStart(node, at);
      r.setEnd(node, at + w.length);
      for (const c of r.getClientRects()) {
        // the space at a line's end comes as a sliver of its own
        if (w.length > 3 && c.width < 8) continue;
        all.push({
          left: c.left - from.left - 3,
          top: c.top - from.top - 1,
          width: c.width + 6,
          height: c.height + 2,
        });
      }
    }
  }
  return all;
}

export default function HintLooks({ look, start }: { look: Look; start: number }) {
  useKeptMode();
  const mounted = useMounted();
  const [n, setN] = useState(start);
  const [place, setPlace] = useState<Element | null>(null);
  const [lit, setLit] = useState<Box[]>([]);

  useEffect(() => {
    if (!mounted) return;
    const find = () => {
      const area = document.querySelector(`.${shell.area}`);
      const button = document.querySelector<HTMLElement>('[aria-controls="quiz-hint"]');
      const choices = document.querySelector('[class*="__choices"]');
      if (!area || !button || !choices) return false;
      const where =
        look === "side"
          ? area
          : look === "under"
            ? choices.parentElement
            : document.querySelector(`.${shell.passageText}`);
      setPlace(where);
      return true;
    };
    if (find()) return;
    const wait = setInterval(() => find() && clearInterval(wait), 100);
    return () => clearInterval(wait);
  }, [mounted, look]);

  useEffect(() => {
    const button = document.querySelector<HTMLElement>('[aria-controls="quiz-hint"]');
    if (!place || !button) return;
    const more = () => setN((now) => Math.min(3, now + 1));
    button.addEventListener("click", more);
    const word = button.querySelector(`.${shell.barWord}`);
    // a phone's bar has room for one word beside its dots
    if (word && look !== "side" && innerWidth > 700) word.textContent = n ? "Next hint" : "Hint";
    if (n === 3 && look !== "side") button.setAttribute("disabled", "");
    const area = document.querySelector(`.${shell.area}`);
    if (look === "side" && n > 0) area?.setAttribute("data-aside", "");
    const draw = () => look === "words" && n > 0 && setLit(boxes(place, HINTS[n - 1].light));
    draw();
    addEventListener("resize", draw);
    return () => {
      button.removeEventListener("click", more);
      removeEventListener("resize", draw);
    };
  }, [place, look, n]);

  if (!mounted) return null;
  return (
    <div className={`kp-shell ${portalFontVars} ${styles.mock}`}>
      <QuizShell
        mode={modeFor("skill", { hasTutor: false })}
        questions={questions}
        total={8}
        attemptKey="hint-looks"
        index={0}
        section="Precise word choice"
        reviews={NONE}
        onNavigate={() => {}}
        onExit={() => {}}
        onSubmit={() => {}}
        onFinish={() => {}}
      />
      {place &&
        n > 0 &&
        createPortal(<Hints look={look} n={n} lit={lit} onMore={() => setN(n + 1)} />, place)}
    </div>
  );
}

type HintsProps = { look: Look; n: number; lit: Box[]; onMore: () => void };

function Hints({ look, n, lit, onMore }: HintsProps) {
  if (look === "words") {
    return (
      <>
        {lit.map((box) => (
          <i key={`${box.left}-${box.top}`} className={styles.lit} style={box} aria-hidden="true" />
        ))}
        <p className={styles.said} role="status">
          {n === 2 ? (
            <>
              <mark>The words after the colon</mark> tell you how well the method works.
            </>
          ) : (
            HINTS[n - 1].say
          )}
        </p>
      </>
    );
  }
  const list = (
    <ol className={styles.list}>
      {HINTS.slice(0, n).map((h) => (
        <li key={h.say}>{h.say}</li>
      ))}
    </ol>
  );
  if (look === "under") {
    return (
      <section className={styles.under} aria-label="Hints">
        <h3>Hints</h3>
        {list}
      </section>
    );
  }
  return (
    <aside className={`${shell.aside} ${styles.side}`} aria-label="Hints">
      <h2>Hints</h2>
      {list}
      {n < 3 && (
        <button type="button" className={styles.more} onClick={onMore}>
          Next hint
        </button>
      )}
    </aside>
  );
}
