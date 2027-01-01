// Any stored question on the real quiz screen, for scripts/question-display/screen-check.mjs. The
// questions come from a file outside the repository (QUIZ_BANK_FILE, read by server.mjs): the
// repository is public and never holds a real question. window.showQuestion(i) draws the i-th one;
// ?i=N opens on it. ?answered=1 shows each as answered wrong, with its explanation open (the lines of
// the file then hold correct_answer and the explanation's fields too).
import { createRoot } from "react-dom/client";
import "../../../src/app/globals.css";
import "../../../src/app/math-lines.css";
import { themeStyleSheet } from "../../../src/lib/themes/palettes";
import { quizRoleStyleSheet } from "../../../src/lib/themes/quiz-roles";
import { ThemeProvider } from "../../../src/components/shared/ThemeProvider";
import { QuizShell } from "../../../src/components/learn/quiz-shell/QuizShell";
import { loadFigureEngine } from "../../../src/components/learn/figures/engine-loader";
import { modeFor } from "../../../src/lib/quiz/mode";
import { toStudentQuizQuestion, toStudentQuizReview } from "../../../src/lib/student-quiz-payload";

declare global {
  interface Window {
    showQuestion(i: number): Promise<string>;
  }
}

const sheet = document.createElement("style");
sheet.textContent = `${themeStyleSheet()}\n${quizRoleStyleSheet()}`;
document.head.append(sheet);
const params = new URLSearchParams(location.search);
const theme = params.get("theme") ?? "observatory";
try {
  localStorage.setItem("karman-theme:visitor", theme);
} catch {
  // a private window keeps no theme
}
document.documentElement.dataset.theme = theme;
if (theme === "day") document.documentElement.dataset.kpMode = "light";
document.body.style.background = "var(--quiz-bg)";
const root = createRoot(document.getElementById("root")!);
const nothing = () => undefined;

window.showQuestion = async (i) => {
  await loadFigureEngine();
  const raw = await (await fetch(`/bank-question/${i}`)).json();
  const q = toStudentQuizQuestion(raw);
  const answered = params.get("answered") === "1";
  const wrong =
    raw.answer_format === "numeric_entry" ? "999" : raw.correct_answer === "A" ? "B" : "A";
  root.render(
    <ThemeProvider>
      <QuizShell
        key={q.id}
        mode={modeFor("skill", { baseSeconds: 1920, hasTutor: false })}
        questions={[q]}
        attemptKey={`bank-${q.id}`}
        index={0}
        section={q.subject === "math" ? "Math" : "Reading and Writing"}
        onNavigate={nothing}
        onSubmit={nothing}
        onFinish={nothing}
        onExit={nothing}
        onReportProblem={nothing}
        reviews={answered ? { [q.id]: toStudentQuizReview(raw, false, wrong) } : {}}
        startedAtMs={Date.now()}
        noWorld
        hasCalculator={q.subject === "math"}
        accommodation="standard"
      />
    </ThemeProvider>
  );
  return q.id;
};
void window.showQuestion(Number(params.get("i") ?? 0));
