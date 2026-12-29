import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import "@/app/tokens.css";
import { themeStyleSheet } from "@/lib/themes/palettes";
import { quizRoleStyleSheet } from "@/lib/themes/quiz-roles";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { loadFigureEngine } from "@/components/learn/figures/engine-loader";
import { modeFor } from "@/lib/quiz/mode";
import { PLACE_ATTR } from "@/lib/places/today";
import { QUESTIONS } from "./questions";

const params = new URLSearchParams(location.search);
const sheet = document.createElement("style");
sheet.textContent = `${themeStyleSheet()}\n${quizRoleStyleSheet()}
@font-face { font-family: "Hanken Grotesk"; src: url("/skill-cards/hanken.woff2"); font-weight: 100 900; }
#root { font-family: "Hanken Grotesk", system-ui, sans-serif; }`;
document.head.append(sheet);
const root = document.documentElement;
root.dataset.kpMode = params.get("mode") ?? "dark";
root.setAttribute(PLACE_ATTR, params.get("place") ?? "14");

const q = QUESTIONS[params.get("q") ?? "math"];
const nothing = () => undefined;
await loadFigureEngine();
createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <QuizShell
      mode={modeFor("skill", { baseSeconds: 1920, hasTutor: false })}
      questions={[q, ...Object.values(QUESTIONS).filter((o) => o !== q)]}
      attemptKey={`ideas-${Date.now()}`}
      index={0}
      section={q.subject === "math" ? "Math" : "Reading and Writing"}
      onNavigate={nothing}
      onSubmit={nothing}
      onFinish={nothing}
      onExit={nothing}
      onReportProblem={nothing}
      reviews={{}}
      startedAtMs={Date.now()}
      hasCalculator={q.subject === "math"}
      accommodation="standard"
    />
  </ThemeProvider>
);
