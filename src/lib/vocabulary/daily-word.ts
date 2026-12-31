// Word Line's rules (src/app/dashboard/student/_portal/Wordline.tsx): the accepted guesses and the scoring.
export const MAX_GUESSES = 6;

export type LetterResult = "correct" | "present" | "absent";

export function parseAcceptedGuesses(raw: string, length: number): Set<string> {
  const words = raw
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .join(",")
    .split(",");
  const spelling = new RegExp(`^[a-z]{${length}}$`);
  if (words.some((word) => !spelling.test(word))) throw new Error("Invalid accepted-guess list");
  return new Set(words.map((word) => word.toUpperCase()));
}

export function scoreGuess(guess: string, answer: string): LetterResult[] {
  if (guess.length !== answer.length) throw new Error("Guess length must match the answer");
  const result: LetterResult[] = Array(guess.length).fill("absent");
  const remaining = new Map<string, number>();

  for (let index = 0; index < answer.length; index++) {
    if (guess[index] === answer[index]) result[index] = "correct";
    else remaining.set(answer[index], (remaining.get(answer[index]) ?? 0) + 1);
  }
  for (let index = 0; index < guess.length; index++) {
    if (result[index] === "correct") continue;
    const count = remaining.get(guess[index]) ?? 0;
    if (count > 0) {
      result[index] = "present";
      remaining.set(guess[index], count - 1);
    }
  }
  return result;
}

export function keyboardFeedback(
  guesses: readonly string[],
  answer: string
): Map<string, LetterResult> {
  const rank: Record<LetterResult, number> = { absent: 0, present: 1, correct: 2 };
  const feedback = new Map<string, LetterResult>();
  for (const guess of guesses) {
    scoreGuess(guess, answer).forEach((result, index) => {
      const letter = guess[index];
      const previous = feedback.get(letter);
      if (!previous || rank[result] > rank[previous]) feedback.set(letter, result);
    });
  }
  return feedback;
}
