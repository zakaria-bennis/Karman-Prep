// How well the student profile finds a hidden problem: `npx tsx scripts/study-plan/profile.ts [students]`.
import { checkPairs, checkOf } from "@/lib/student-profile/check";
import { madeUp, type Hidden } from "@/lib/student-profile/made-up";
import { profileOf, type Habit } from "@/lib/student-profile/profile";
import { tell } from "@/lib/student-profile/skill";

const HIDDEN: Hidden[] = [
  ...(["none", "fast-and-good", "changes-hurt", "guesses", "runs-out", "timed-gap"] as const),
  ...(["fades", "blanks", "slips", "typed"] as const),
];
const each = Number(process.argv[2] ?? 30);
const pct = (n: number, of: number) => `${Math.round((100 * n) / Math.max(1, of))}%`;
const bands: { said: number; came: number }[] = [];
let [guessHit, guessAll, guessFalse, guessNamed] = [0, 0, 0, 0];
for (const hidden of HIDDEN) {
  const named = new Map<Habit, number>();
  for (let n = 1; n <= each; n++) {
    const answers = madeUp(hidden, n);
    for (const h of profileOf(answers).habits) named.set(h, (named.get(h) ?? 0) + 1);
    tell(answers).forEach((a, i) => {
      const really = answers[i].truth === "guessed" || answers[i].truth === "no-time";
      const said = a.stories.guessed + a.stories["no-time"] >= 0.5;
      if (really) guessAll++;
      if (really && said) guessHit++;
      if (said) guessNamed++;
      if (said && !really) guessFalse++;
    });
    if (n <= 5)
      for (const b of checkOf(answers).bands)
        for (let k = 0; k < b.answers; k++) bands.push({ said: b.said, came: b.came });
  }
  console.log(
    hidden.padEnd(14),
    [...named].map(([h, n]) => `${h} ${pct(n, each)}`).join(", ") || "nothing named"
  );
}
console.log(
  `\nguesses found ${pct(guessHit, guessAll)}; of those called a guess, wrong ${pct(guessFalse, guessNamed)}`
);
for (const b of checkPairs(bands).bands)
  console.log(`said ${b.said.toFixed(2)}, came ${b.came.toFixed(2)} (${b.answers} answers)`);
