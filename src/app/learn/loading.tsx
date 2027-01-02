"use client";

// While a quiz, an exam or its start screen is read on the server: the stage it will open on (the live
// landscape and a piece of glass), never a blank screen (DESIGN.md 12). The old top bar of the Learn
// pages steps away for it, as it does for every stage (data-flow-stage, LearnLayout.tsx).
// It is drawn as what is coming, on every screen: a quiz has its two bars and its question between them, the exams
// their list, the level check its one card (2027-01-02).
import { usePathname } from "next/navigation";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizWorld } from "@/components/learn/quiz-shell/QuizWorld";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import stage from "@/components/quiz-flows/stage.module.css";
import l from "./loading.module.css";

const Quiz = () => (
  <div className={l.quiz} aria-hidden="true">
    <i className={l.top} />
    <i className={l.question} data-wait-fade />
    <i className={l.foot} />
  </div>
);

const Exams = () => (
  <div className={l.exams} aria-hidden="true" data-wait-fade>
    <i className={l.back} style={{ width: 96 }} />
    <i className={l.exam} />
    <i className={l.next} />
    <i className={`${l.next} ${l.phone}`} />
  </div>
);

export default function Loading() {
  const at = (usePathname() ?? "").split("/")[2];
  const start = at === "diagnostic";
  return (
    <div className={`${portalFontVars} ${stage.stage}`} data-flow-stage>
      <QuizWorld />
      {at === "tests" ? <Exams /> : !start && <Quiz />}
      <main className={stage.main}>
        {start && (
          <div className={l.pane} aria-hidden="true" data-wait-fade>
            <i className={l.bar} style={{ width: "55%", height: 30 }} />
            <i className={l.bar} style={{ width: "80%", height: 16 }} />
            <i className={l.bar} style={{ width: "70%", height: 16 }} />
            <i className={`${l.bar} ${l.go}`} />
          </div>
        )}
      </main>
      <LoadingLogo frame="plain" />
    </div>
  );
}
