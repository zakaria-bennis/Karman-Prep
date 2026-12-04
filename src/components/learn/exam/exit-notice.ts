// What an exam says when its answers could not be saved on the way out (data audit review,
// 2026-12-04). These are new words, so the notice is OFF until the founder approves them: set `on`
// to true to show it. While it is off, Exit waits for the last save and one retry, then leaves as
// before. The answers stay in this tab (sessionStorage) and are saved when the student comes back
// to the exam in it (the quiz screen reports them again: QuizShell.tsx).
export const EXIT_NOTICE: { on: boolean; text: string; leave: string } = {
  on: false,
  text: "Your answers are not saved yet. Trying again.",
  leave: "Leave anyway",
};
