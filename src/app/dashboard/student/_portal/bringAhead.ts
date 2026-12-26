// What the student is likely to open next, fetched while the page they are on is calm (lib/perf/calm.ts), so that going
// there shows it whole at once: the Library's scene first, then Today's own picture.
import { keepFiles, whenCalm } from "@/lib/perf/calm";
import { HERO_STILL } from "./HeroKarman";
import { FILES, loadMotion, loadPress, loadScene, loadStage } from "./heroes/load";

export const bringAhead = () =>
  whenCalm([
    () => Promise.all([loadMotion(), loadStage(), loadScene(), loadPress()]),
    // its second thread's code: nothing is printed yet
    () => loadPress().then(({ startPress }) => void startPress([])),
    keepFiles(FILES),
    keepFiles([HERO_STILL]),
  ]);
