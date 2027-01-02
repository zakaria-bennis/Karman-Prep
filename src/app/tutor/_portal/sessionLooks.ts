// Session mode's stylesheets, in the order its own files name them. Its code comes after the portal's first screen
// (SessionLater.tsx); its styles stay with the page. Left to come with the code, or named in another order, they made
// the build pack the styles every page shares anew, and the school's and the quiz's pages got 4 to 15 KB heavier
// (scripts/build/check-page-weight.mjs, 2027-01-02).
import "@/components/learn/quiz-shell/quiz-shell.module.css";
import "@/components/learn/quiz-shell/annotate.module.css";
import "@/components/learn/quiz/workspace.module.css";
import "@/components/calculator/CalculatorWindow.module.css";
import "@/components/calculator/calculator-chrome.generated.css";
import "@/components/calculator/calculator.module.css";
import "katex/dist/katex.min.css";
import "@/components/learn/equation-line.css";
import "@/components/learn/figures/figure-roles.css";
import "@/components/learn/figures/figure-glass.css";
import "@/components/learn/quiz-shell/pane.module.css";
import "@/components/learn/quiz-shell/ink.module.css";
import "@/components/learn/quiz-shell/choice-tools.module.css";
import "@/components/learn/quiz-shell/explain/choice-guide.module.css";
import "@/components/learn/quiz-shell/class-picks.module.css";
import "@/components/learn/quiz-shell/explain/ask.module.css";
import "@/components/learn/quiz-shell/explain/panel.module.css";
import "@/components/learn/quiz-shell/explain/explain.module.css";
import "@/components/learn/quiz-shell/explanation.module.css";
import "@/components/learn/quiz-shell/work/photo.module.css";
import "@/components/learn/quiz-shell/work/your-work.module.css";
import "@/app/tutor/_portal/session.module.css";
import "@/app/dashboard/student/_portal/mistakeLogCalculator.module.css";
import "@/components/learn/quiz-shell/more.module.css";
import "@/components/learn/quiz-shell/tool-motion.module.css";
import "@/components/learn/quiz-shell/first-layout.css";
