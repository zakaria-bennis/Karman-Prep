// Prints eight weeks of the study plan for each made-up student: npx tsx scripts/study-plan/simulate.ts [weeks]
import { MADE_UP, simulate, story } from "@/lib/study-plan/simulate";

const weeks = Math.max(1, Math.min(8, Number(process.argv[2]) || 8));
console.log(
  MADE_UP.map((who) => story(who, simulate(who, "2026-12-26", weeks * 7), weeks)).join("\n\n\n")
);
