// When each answer was given in this tab, on the server's clock, kept beside the answers themselves
// (quiz/workspace.ts) so a reload can tell whether the tab's copy or the server's is the newer one
// (reliability A9, 2026-12-22).
const key = (attemptKey: string) => `kp-exam-times:${attemptKey}`;

export function tabTimes(attemptKey: string): Record<string, string> {
  try {
    return JSON.parse(window.sessionStorage.getItem(key(attemptKey)) ?? "{}");
  } catch {
    return {};
  }
}

export function keepTabTime(attemptKey: string, questionId: string, at: string) {
  try {
    const times = { ...tabTimes(attemptKey), [questionId]: at };
    window.sessionStorage.setItem(key(attemptKey), JSON.stringify(times));
  } catch {
    // a private window keeps nothing: after a reload the server's copy is the one shown
  }
}

export function clearTabTimes(attemptKey: string) {
  try {
    window.sessionStorage.removeItem(key(attemptKey));
  } catch {
    // nothing kept
  }
}
