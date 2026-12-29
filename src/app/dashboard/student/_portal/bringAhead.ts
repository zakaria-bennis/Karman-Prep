// What the student is likely to open next, fetched while the page they are on is calm (lib/perf/calm.ts), so that going
// there shows it whole at once: the Library's still picture and its scene first, then Today's own picture.
import { keepFiles, saving, whenCalm } from "@/lib/perf/calm";
import { HERO_STILL } from "./HeroKarman";
import { FILES, loadMotion, loadPress, loadScene, loadStage, stillHere } from "./heroes/load";

export const bringAhead = () => {
  // the picture the Library opens on is not kept waiting for a calm moment: it goes behind everything else by itself
  if (!saving()) keepFiles([stillHere()])().catch(() => {});
  return whenCalm([
    () => Promise.all([loadMotion(), loadStage(), loadScene(), loadPress()]),
    // its second thread's code: nothing is printed yet
    () => loadPress().then(({ startPress }) => void startPress([])),
    keepFiles(FILES),
    keepFiles([HERO_STILL]),
  ]);
};
