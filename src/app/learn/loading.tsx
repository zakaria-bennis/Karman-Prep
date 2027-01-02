"use client";

// While a quiz, an exam or its start screen is read on the server: the stage it will open on (the live
// landscape and a piece of glass), never a blank screen (DESIGN.md 12). The old top bar of the Learn
// pages steps away for it, as it does for every stage (data-flow-stage, LearnLayout.tsx).
// On a phone it is drawn as what is coming: a quiz has its two bars and its question between them, the exams their
// list, the level check its one card. All three were one card in the middle, which no quiz has (2027-01-02).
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
    <i style={{ height: 390, borderRadius: 28 }} />
    <i style={{ height: 132 }} />
    <i style={{ height: 132 }} />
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
        <div
          className={l.pane}
          data-wide={start ? undefined : ""}
          aria-hidden="true"
          data-wait-fade
        >
          <i className={l.bar} style={{ width: "55%", height: 30 }} />
          <i className={l.bar} style={{ width: "80%", height: 16 }} />
          <i className={l.bar} style={{ width: "70%", height: 16 }} />
          <i className={`${l.bar} ${l.go}`} />
        </div>
      </main>
      <LoadingLogo frame="plain" />
    </div>
  );
}
