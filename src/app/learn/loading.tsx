// While a quiz, an exam or its start screen is read on the server: the stage it will open on (the live
// landscape and a piece of glass), never a blank screen (DESIGN.md 12). The old top bar of the Learn
// pages steps away for it, as it does for every stage (data-flow-stage, LearnLayout.tsx).
import { portalFontVars } from "@/components/portal/fonts";
import { QuizWorld } from "@/components/learn/quiz-shell/QuizWorld";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import stage from "@/components/quiz-flows/stage.module.css";
import l from "./loading.module.css";

export default function Loading() {
  return (
    <div className={`${portalFontVars} ${stage.stage}`} data-flow-stage>
      <QuizWorld />
      <main className={stage.main}>
        <div className={l.pane} aria-hidden="true" data-wait-fade>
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
