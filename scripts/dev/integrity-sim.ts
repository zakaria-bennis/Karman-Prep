// Runs the simulated students (src/lib/integrity/simulate.ts) through the bar for telling a tutor
// and prints the table for docs/integrity/signals.md. THESE ARE SIMULATIONS, NOT REAL STUDENTS.
//   npx tsx scripts/dev/integrity-sim.ts [months per profile, default 2000] [seed]
import { CHEATS, HONEST, run } from "../../src/lib/integrity/simulate";

const months = Number(process.argv[2] ?? 2000);
const seed = Number(process.argv[3] ?? 1);
const honest = run(HONEST, months, seed);
const cheats = run(CHEATS, Math.max(200, Math.round(months / 4)), seed + 1);
const all = honest.reduce((n, t) => n + t.flagged, 0);
const total = honest.reduce((n, t) => n + t.months, 0);
console.log(`Honest (${total} simulated student months)`);
for (const t of honest)
  console.log(
    `  ${t.profile.padEnd(40)} ${t.flagged} of ${t.months}, ${((t.flagged * 1000) / t.months).toFixed(2)} per 1,000`
  );
console.log(
  `  All honest: ${all} false alarms, ${((all * 1000) / total).toFixed(2)} per 1,000 months`
);
console.log(`Cheating`);
for (const t of cheats)
  console.log(
    `  ${t.profile.padEnd(40)} ${t.flagged} of ${t.months}, ${Math.round((t.flagged * 100) / t.months)}% caught`
  );
