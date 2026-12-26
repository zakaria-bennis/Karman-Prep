"use client";
// Every explanation layout (samples.ts) on the product's own screens, so what is judged here is what a
// student would see. The ask bar's answers come from this page (madeUpAnswer): nothing is sent anywhere,
// and a production build holds neither the page nor the answers.
import Link from "next/link";
import { SKILLS72 } from "@/lib/skills/ids72";
import { useMemo } from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import { AskBarOn, type AskHost } from "@/components/learn/quiz-shell/explain/ask-state";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { ReviewedQuestion } from "@/components/learn/quiz-shell/ReviewedQuestion";
import frame from "@/components/quiz-flows/frame.module.css";
import { modeFor } from "@/lib/quiz/mode";
import { QuestionView } from "@/app/dashboard/student/_portal/MistakeLogViews";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import mlog from "@/app/dashboard/student/_portal/mistakeLog.module.css";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import type { Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { everySkill } from "@/app/dashboard/student/_portal/progressBreakdowns";
import { STUDENTS } from "@/app/dashboard/student/_portal/progressData";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { sampleOf } from "@/lib/portal/mistake-sample";
import { sampleQuestion, sampleReview, type LayoutSample } from "./sample";
import { LAYOUT_SAMPLES, SAMPLE_KEYS, type SampleKey } from "./samples";
import styles from "./layouts.module.css";

type Props = {
  sample: SampleKey;
  /** One skill's own question, in place of the sample. */
  given?: LayoutSample;
  view: "quiz" | "log" | "report";
  parts: boolean;
  right: boolean;
  twice: boolean;
  told: boolean;
  ask: "0" | "1" | "limit" | "error";
  night: boolean;
  bar: boolean;
};

const student = STUDENTS.weeks3;

/** The sample as the Mistake Log keeps a past answer. */
function askedOf(key: SampleKey, s: LayoutSample, how: { parts: boolean; right: boolean }): Asked {
  const q = sampleQuestion(key, s);
  const review = sampleReview(s, how);
  const found =
    everySkill.find((f) => f.skill.name === SKILLS72.find((x) => x.id === s.skill)?.name) ??
    everySkill.find((f) => (f.section === "Math") === (s.subject === "math")) ??
    everySkill[0];
  return {
    id: `sample:${key}`,
    number: SAMPLE_KEYS.indexOf(key) + 1,
    day: student.days,
    mode: "skill",
    session: "sample",
    sessionName: found.skill.name,
    found,
    right: how.right,
    seconds: 74,
    picked: "ABCD".indexOf(String(review.studentAnswer)),
    sample: sampleOf(
      { student: q, answer: { correctAnswer: s.correct }, review } as unknown as Parameters<
        typeof sampleOf
      >[0],
      String(review.studentAnswer)
    ),
    bookmarked: false,
    flagged: false,
  };
}

/** Answers to look at, made up here and written nowhere else. */
const madeUpAnswer = (how: Props["ask"]): AskHost | undefined => {
  if (process.env.NODE_ENV === "production" || how === "0") return undefined;
  let left = 3;
  const host: AskHost = async (_id, said) => {
    const question = "text" in said ? said.text : "Why does the sentence turn there?";
    await new Promise((done) => setTimeout(done, 1400));
    if (how === "error") return { ok: false, why: "error" };
    if (how === "limit") return { ok: false, why: "limit" };
    left -= 1;
    const spoken = "text" in said ? {} : { heard: question, say: null };
    if (said.how === "back")
      return {
        ok: true,
        left,
        ...spoken,
        gotIt: true,
        reply:
          "Yes: the word has to agree with the turn, not with the topic. Try a new one like it.",
      };
    return {
      ok: true,
      left,
      ...spoken,
      reply: /\d/.test(question)
        ? "Put the number back into the first line and read across. If both sides come out the same, it works; if they do not, it is one of the slips above."
        : "Your choice fits the topic, but not what the sentence is doing. Read the sentence again and stop at the green words: they point the other way. The right answer has to agree with them.",
    };
  };
  host.looksWrong = async () => {
    await new Promise((done) => setTimeout(done, 600));
    return how !== "error";
  };
  return host;
};

/** What a student is told once an answer they doubted has been checked. */
const VERDICTS = [
  {
    id: "sample",
    asked: "Why is the radius 12?",
    karmanWas: "wrong" as const,
    words: "The radius is 6. The 12 in the question is the diameter, so it is halved first.",
  },
];

function Switches(props: Props) {
  const { sample, given, view, parts, right, ask, night } = props;
  const to = (next: Partial<Record<keyof Props, string>>) =>
    `/dev/explanation-layouts?${new URLSearchParams({
      ...(given ? { skill: given.skill } : { sample }),
      view,
      parts: parts ? "1" : "0",
      right: right ? "1" : "0",
      ask,
      night: night ? "1" : "0",
      ...next,
    })}`;
  return (
    <nav className={styles.bar} aria-label="Sample switches">
      {SAMPLE_KEYS.map((key) => (
        <Link
          key={key}
          href={`/dev/explanation-layouts?sample=${key}`}
          aria-current={(!given && key === sample) || undefined}
        >
          {LAYOUT_SAMPLES[key].title}
        </Link>
      ))}
      <i aria-hidden="true" />
      {SKILLS72.map(({ id, name }) => (
        <Link
          key={id}
          href={`/dev/explanation-layouts?skill=${id}`}
          aria-current={given?.skill === id || undefined}
        >
          {name}
        </Link>
      ))}
      <i aria-hidden="true" />
      <Link href={to({ view: view === "quiz" ? "log" : "quiz" })}>
        {view === "quiz" ? "Mistake Log" : "Quiz"}
      </Link>
      <Link href={to({ parts: parts ? "0" : "1" })}>{parts ? "Plain text" : "In parts"}</Link>
      <Link href={to({ right: right ? "0" : "1" })}>{right ? "Missed" : "Right"}</Link>
      <Link href={to({ ask: ask === "0" ? "1" : "0" })}>
        {ask === "0" ? "Ask bar" : "No ask bar"}
      </Link>
      <Link href={to({ night: night ? "0" : "1" })}>{night ? "Light" : "Dark"}</Link>
    </nav>
  );
}

export default function ExplanationLayouts(props: Props) {
  const { given, view, parts, right, ask, night, bar } = props;
  const sample = (given?.skill ?? props.sample) as SampleKey;
  useMode(night);
  // the quiz keeps its own clock, so it is drawn in the browser only, as a student's quiz is
  const mounted = useMounted();
  const s = given ?? LAYOUT_SAMPLES[sample];
  const questions = useMemo(() => [sampleQuestion(sample, s)], [sample, s]);
  const reviews = useMemo(
    () => ({ [questions[0].id]: sampleReview(s, { parts, right }) }),
    [questions, s, parts, right]
  );
  const onAsk = useMemo(() => madeUpAnswer(ask), [ask]);
  return (
    <AskBarOn on={ask !== "0"} voice verdicts={props.told ? VERDICTS : undefined}>
      {view === "quiz" && !mounted ? null : view === "quiz" ? (
        // Inside the portal's own type (kp-shell), as the quiz is when a student opens it there.
        <div className={`kp-shell ${portalFontVars}`}>
          <QuizShell
            key={`${sample}-${parts}-${right}-${ask}`}
            mode={modeFor("skill", { hasTutor: false })}
            questions={questions}
            total={1}
            attemptKey={`explanation-layout-${sample}`}
            index={0}
            section={s.title}
            reviews={reviews}
            hasCalculator={s.subject === "math"}
            onNavigate={() => {}}
            onExit={() => {}}
            onSubmit={() => {}}
            onFinish={() => {}}
            onAsk={onAsk}
            missedBefore={props.twice}
          />
        </div>
      ) : view === "report" ? (
        <div className={`${frame.frame} ${portalFontVars}`}>
          <main style={{ maxWidth: 1000, margin: "0 auto", padding: 20 }}>
            <ReviewedQuestion q={questions[0]} number={1} review={reviews[questions[0].id]} />
          </main>
        </div>
      ) : (
        <div
          className={`kp-shell ${portalFontVars} ${shell.shell}`}
          data-mode={night ? "dark" : "light"}
        >
          <PortalPlace />
          <main className={`${lib.library} ${mlog.mistakes} ${styles.log}`}>
            <section
              className={`figure-glass ${lib.glass} ${mlog.reading}`}
              aria-label={`Question ${SAMPLE_KEYS.indexOf(sample) + 1}`}
            >
              <div key={`${sample}-${parts}-${right}`} className={mlog.sheet}>
                <QuestionView
                  student={student}
                  q={askedOf(sample, s, { parts, right })}
                  marked={{ bookmarked: false, flagged: false }}
                  flags={false}
                  named={false}
                  ways={{}}
                  onMark={() => undefined}
                  onStep={{}}
                  onSkill={() => undefined}
                />
              </div>
            </section>
          </main>
        </div>
      )}
      {bar && <Switches {...props} />}
    </AskBarOn>
  );
}
