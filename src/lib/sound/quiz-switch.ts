// The quiz's own Sounds switch (the More menu, and Settings on the older pages). Founder decision
// 2026-10-27: on by default. It is kept on this device, and it silences every sound that belongs
// to a quiz (catalog.ts marks them); the account's Sounds settings silence everything.
const KEY = "karman-quiz-sounds";
const listeners = new Set<() => void>();
let memory: boolean | null = null;

export function quizSoundsEnabled(): boolean {
  if (memory !== null) return memory;
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setQuizSounds(on: boolean) {
  memory = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* Kept in memory when storage is blocked. */
  }
  for (const l of listeners) l();
}

export function subscribeQuizSounds(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
