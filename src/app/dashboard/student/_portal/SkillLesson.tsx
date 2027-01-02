"use client";

// The lesson's side of a skill's page (SkillPage.tsx). The lesson itself is done in its player
// (lesson/LessonPlayer.tsx); here is a picture from it, what it goes through with a tick at each part done,
// and the way in. A skill with a film shows the film there instead. Underneath: the strategy, folded, with its
// traps and how to do it on the calculator, and then its quiz (founder, 2026-12-28: one row for the strategy,
// no tip of its own beside it).
import kit from "@/components/portal-kit/kit.module.css";
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { lessonFor, type SkillLessonData } from "@/lib/lessons";
import { partsDone, stateOf } from "@/lib/lessons/place";
import { playableFor } from "@/lib/lessons/playable";
import type { Playable } from "@/lib/lessons/steps";
import { strategyQuiz } from "@/lib/student/quiz-routes";
import { Figure } from "./lesson/figures/Figure";
import { LessonText } from "./lesson/LessonText";
import { useLessons } from "./lesson/lessonStore";
import { useSprings } from "./lesson/steps/kit";
import { useLessonPlayer } from "./lesson/useLessonPlayer";
import s from "./lesson/panel.module.css";
import { Tile } from "./practice";
import { Say } from "./settingsControls";

type Loaded = { id: string; data: SkillLessonData | null; play: Playable | null; failed?: boolean };

function Tick({ state }: { state: "done" | "next" | "ahead" }) {
  return (
    <span className={s.tick} data-state={state} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="28" height="28">
        {state === "done" && <path d="M5 12.500l4.500 4.500L19 7.500" />}
        {state === "next" && <path d="M9.500 7v10l7.500-5z" />}
      </svg>
    </span>
  );
}

/** A row that opens under itself. */
function Fold({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  const { still, slide } = useSprings();
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={s.fold}>
      <button
        type="button"
        className={s.row}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          // the browser holds on to what is in sight below the row, and with little room threw the page past
          // the words that just opened: for this one change it lets go
          const page = document.documentElement.style;
          page.setProperty("overflow-anchor", "none");
          setTimeout(() => page.removeProperty("overflow-anchor"), 600);
          setOpen(!open);
        }}
      >
        {icon}
        <b>{title}</b>
        <motion.svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          aria-hidden="true"
          initial={false}
          animate={{ rotate: open ? 90 : 0 }}
          transition={slide}
        >
          <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
        </motion.svg>
      </button>
      {open && (
        <motion.div
          id={id}
          className={s.inside}
          initial={still ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={slide}
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

const Steps = ({ steps }: { steps: string[] }) => (
  <ol className={s.steps}>
    {steps.map((step, i) => (
      <li key={i}>
        <LessonText text={step} />
      </li>
    ))}
  </ol>
);

const NotesMark = () => (
  <span className={s.mark} aria-hidden="true">
    <svg viewBox="0 0 24 24" width="26" height="26">
      <path d="M6 4h12v16H6zM9 8.500h6M9 12h6M9 15.500h3.500" />
    </svg>
  </span>
);

export function SkillLesson({
  id,
  name,
  lead,
  underFilm,
  practicing = false,
}: {
  id: string;
  name: string;
  /** The skill's film stands above it (lesson/LessonFilm.tsx), and says what the picture and the parts do. */
  underFilm: boolean;
  /** The student's class is in a practice on it: the lesson and the strategy to go to, and no quiz. */
  practicing?: boolean;
  /** It is the page's one main button (SkillPage.tsx). */
  lead: boolean;
}) {
  const [now, setNow] = useState<Loaded | null>(null);
  const { all } = useLessons();
  const { layer, open, failed } = useLessonPlayer();
  const { still, slide } = useSprings();

  useEffect(() => {
    let live = true;
    Promise.all([lessonFor(id), playableFor(id)])
      .then(([data, play]) => live && setNow({ id, data, play }))
      .catch(() => live && setNow({ id, data: null, play: null, failed: true }));
    return () => {
      live = false;
    };
  }, [id]);

  if (now?.id !== id)
    return <div className={s.waiting} data-under={underFilm || undefined} aria-busy="true" />;
  if (now.failed || failed)
    return <Say tone="problem">This didn&rsquo;t load. Try again in a moment.</Say>;
  const { data, play } = now;
  if (!data || !play) return <p className={s.missing}>No lesson for {name} yet</p>;

  const state = stateOf(play, all);
  // a lesson that was finished has every part done, also one finished before the parts were counted
  const done = state === "done" ? play.parts.map((p) => p.id) : partsDone(all);
  const next = state === "done" ? -1 : play.parts.findIndex((p) => !done.includes(p.id));
  const math = data.skill.section === "Math";
  const tip = data.tip;
  return (
    <motion.article
      className={s.panel}
      aria-label={`Lesson: ${name}`}
      initial={still ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={slide}
    >
      <div className={s.top} data-under={underFilm || undefined}>
        {!underFilm && <Figure fig={data.figure} className={s.figure} />}
        <div className={s.way}>
          {!underFilm && (
            <ol className={s.parts}>
              {play.parts.map((p, i) => (
                <li key={p.id}>
                  <button type="button" onClick={() => open(id, p.id)}>
                    <Tick state={done.includes(p.id) ? "done" : i === next ? "next" : "ahead"} />
                    <span>
                      <LessonText text={p.title} />
                      {done.includes(p.id) && <span className="sr-only">, done</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <button
            type="button"
            className={`${lead ? kit.go : kit.quiet} ${s.start}`}
            onClick={() => open(id)}
          >
            {state === "new" ? "Start lesson" : state === "going" ? "Keep going" : "Do it again"}
          </button>
        </div>
      </div>

      <div className={s.rest}>
        <Fold icon={<NotesMark />} title="Strategy">
          <h3>{data.strategy.name}</h3>
          <Steps steps={data.strategy.steps} />
          {data.rules && (
            <ul className={s.keys} aria-label="Rules">
              {data.rules.map((r, i) => (
                <li key={i}>
                  <LessonText text={r} display />
                </li>
              ))}
            </ul>
          )}
          <ul className={s.traps}>
            {data.traps.map((t) => (
              <li key={t.name}>
                <b>{t.name}</b>
                <LessonText text={t.text} />
              </li>
            ))}
          </ul>
          {tip && (
            <>
              <h3>{math ? "On the calculator" : tip.title}</h3>
              {math && <b>{tip.title}</b>}
              <Steps steps={tip.steps} />
              {tip.type && tip.type.length > 0 && (
                <ol className={s.keys} aria-label="What to type">
                  {tip.type.map((line, i) => (
                    <li key={i}>
                      <code>{line}</code>
                    </li>
                  ))}
                </ol>
              )}
              {tip.note && (
                <p>
                  <LessonText text={tip.note} />
                </p>
              )}
            </>
          )}
        </Fold>
        {!practicing && (
          <Link className={s.row} href={strategyQuiz(id).path}>
            <Tile name="strategy" />
            <b>Strategy quiz</b>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
            </svg>
          </Link>
        )}
      </div>
      {layer}
    </motion.article>
  );
}
