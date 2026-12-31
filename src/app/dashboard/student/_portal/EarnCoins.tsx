"use client";

// Too few coins for what is on the page: in place of a button that does nothing, the way to earn the rest.
// The Daily 10 while it is still to do; then whatever else today still has, which Today opens; then Endless
// mode. The coins are counted again as soon as it is finished. The button's words are the founder's own
// (2026-12-25), never to be changed; a screen reader also hears what it starts.
import kit from "@/components/portal-kit/kit.module.css";
import { isLocked } from "@/lib/portal/locks";
import { useLessKnown } from "./lessKnown";
import { startAtHome, tasksLeft } from "./nextTask";
import { DAILY } from "./homeworkStart";
import { usePortalData } from "./portalData";
import { demoOf } from "./play/requestOf";
import { usePlay } from "./play/usePlay";
import { StartArrow } from "./StartArrow";
import { useFreshPage } from "./useFreshPage";

const WORDS = "You're broke, go study";

export function EarnCoins() {
  const data = usePortalData();
  const freshPage = useFreshPage();
  const section = useLessKnown();
  const { layer, play } = usePlay(undefined, (finished) => {
    if (finished) freshPage();
  });
  // Free's questions are used up: only what asks for none of them pays
  const out = !!data && isLocked("questions", data.planId, data.access);
  const left = data
    ? tasksLeft({
        dailyDone: data.today.dailyDone,
        challengeDone: data.today.challengeDone,
        work: (data.homework?.work ?? []).filter((w) => w.from === 0),
        out,
        dailyBegun: !!data.begun?.daily,
      })
    : [{ id: DAILY, name: "Daily 10" }];
  const task = left.find((t) => t.id === DAILY) ?? left[0];
  if (!task && out) return null;
  const start = () => {
    if (!task) return play({ kind: "endless", scope: { kind: "section", section } });
    if (task.id !== DAILY) return startAtHome(task.id);
    play(data ? { kind: "daily" } : demoOf("daily"));
  };
  return (
    <>
      <button
        type="button"
        className={`${kit.go} ${kit.start}`}
        aria-label={`${WORDS}. Starts ${task ? `your ${task.name}` : "Endless mode"}.`}
        onClick={start}
      >
        {WORDS}
        <StartArrow />
      </button>
      {layer}
    </>
  );
}
