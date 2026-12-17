"use client";
// The three sample explanations (samples.ts) on the two screens that show an explanation:
//   quiz  the real quiz screen, the sample missed, its explanation in the pane beside the
//         question (under it on a phone);
//   log   the Mistake Log's own question view on the portal's reading glass.
// Both are the product's components, so what is judged here is what a student would see.
import Link from "next/link";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import PortalFlight from "@/components/portal/PortalFlight";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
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
import { SAMPLES, SAMPLE_KEYS, reviewOf, type ExplanationSample, type SampleKey } from "./samples";
import styles from "./samples.module.css";

type Props = {
  sample: SampleKey;
  view: "quiz" | "log";
  night: boolean;
  withFigure: boolean;
  bar: boolean;
};

const student = STUDENTS.weeks3;
const found = everySkill.find((f) => f.section === "Math") ?? everySkill[0];

/** The sample as the Mistake Log keeps a past answer (lib/portal/mistakes.ts, sampleOf). */
function askedOf(key: SampleKey, s: ExplanationSample, withFigure: boolean): Asked {
  const letters = s.question.answer_choices.map((c) => c.letter);
  return {
    id: `sample:${key}`,
    number: SAMPLE_KEYS.indexOf(key) + 1,
    day: student.days,
    mode: "skill",
    session: "sample",
    sessionName: found.skill.name,
    found,
    right: false,
    seconds: 74,
    picked: letters.indexOf(s.picked),
    sample: {
      prompt: s.question.question_text,
      choices: s.question.answer_choices.map((c) => c.choice_text),
      answer: letters.indexOf(s.correct),
      why: s.explanation,
      ...(withFigure ? { whyFigure: s.figure } : {}),
    },
    bookmarked: false,
    flagged: false,
  };
}

function Switches({ sample, view, night, withFigure }: Props) {
  const to = (next: Partial<Record<"sample" | "view" | "night" | "figure", string>>) => {
    const q = new URLSearchParams({
      sample,
      view,
      night: night ? "1" : "0",
      figure: withFigure ? "1" : "0",
      ...next,
    });
    return `/dev/explanation-figures?${q}`;
  };
  return (
    <nav className={styles.bar} aria-label="Sample switches">
      {SAMPLE_KEYS.map((key) => (
        <Link key={key} href={to({ sample: key })} aria-current={key === sample || undefined}>
          {SAMPLES[key].title}
        </Link>
      ))}
      <i aria-hidden="true" />
      <Link href={to({ view: "quiz" })} aria-current={view === "quiz" || undefined}>
        Quiz
      </Link>
      <Link href={to({ view: "log" })} aria-current={view === "log" || undefined}>
        Mistake Log
      </Link>
      <i aria-hidden="true" />
      <Link href={to({ night: night ? "0" : "1" })}>{night ? "Light" : "Dark"}</Link>
      <Link href={to({ figure: withFigure ? "0" : "1" })}>
        {withFigure ? "No figure" : "Figure"}
      </Link>
    </nav>
  );
}

export default function ExplanationSamples(props: Props) {
  const { sample, view, night, withFigure, bar } = props;
  useMode(night);
  // the quiz keeps its own clock, so it is drawn in the browser only, as a student's quiz is
  const mounted = useMounted();
  const s = SAMPLES[sample];
  return (
    <>
      {view === "quiz" && !mounted ? null : view === "quiz" ? (
        // Inside the portal's own type (kp-shell), as the quiz is when a student opens it there.
        <div className={`kp-shell ${portalFontVars}`}>
          <QuizShell
            mode={modeFor("skill", { hasTutor: false })}
            questions={[s.question]}
            total={1}
            attemptKey={`explanation-figure-${sample}-${withFigure}`}
            index={0}
            section="Math"
            topic=""
            reviews={{ [s.question.id]: reviewOf(s, withFigure) }}
            hasCalculator
            onNavigate={() => {}}
            onExit={() => {}}
            onSubmit={() => {}}
            onFinish={() => {}}
          />
        </div>
      ) : (
        <div
          className={`kp-shell ${portalFontVars} ${shell.shell}`}
          data-mode={night ? "dark" : "light"}
        >
          <PortalFlight world />
          <main className={`${lib.library} ${mlog.mistakes} ${styles.log}`}>
            <section
              className={`figure-glass ${lib.glass} ${mlog.reading}`}
              aria-label={`Question ${SAMPLE_KEYS.indexOf(sample) + 1}`}
            >
              <div key={`${sample}-${withFigure}`} className={mlog.sheet}>
                <QuestionView
                  student={student}
                  q={askedOf(sample, s, withFigure)}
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
    </>
  );
}
