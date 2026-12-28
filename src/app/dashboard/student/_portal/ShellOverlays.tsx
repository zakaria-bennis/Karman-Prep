"use client";

// What lies over the portal now and then: the Upgrade sheet a locked thing opens (Upgrade.tsx), a new
// student's first welcome (Welcome.tsx) and, after it, a Cohort or Private student's way in
// (Entry.tsx: the score report or the placement exam). And, after a reload, the activity the student
// was in (play/ResumeIfKept.tsx); and what the portal says when something did not go through (Said.tsx).
import { Suspense } from "react";
import { Entry, Welcome } from "./lazyTabs";
import { ResumeIfKept } from "./play/ResumeIfKept";
import { useQuizUp } from "./play/quizUp";
import { usePortalData } from "./portalData";
import Said from "./Said";
import Upgrade from "./Upgrade";

export function ShellOverlays({
  welcome,
  paid,
  onWelcomed,
  entering,
  onEntered,
  still,
}: {
  welcome: boolean;
  /** The student has just paid (?welcome=1): the welcome celebrates. */
  paid: boolean;
  onWelcomed: () => void;
  /** The way in is to be asked (Entry.tsx, useEntryAsk), once the welcome is done. */
  entering: boolean;
  onEntered: () => void;
  still: boolean;
}) {
  const real = usePortalData();
  const entry = real?.entry ?? null;
  const asking = entering && !welcome;
  // a quiz the reload brought back comes first; these wait for it to close
  const quiz = useQuizUp(false);
  return (
    <>
      <Upgrade />
      <Said still={still} />
      {real && <ResumeIfKept />}
      <Suspense>
        {welcome && !quiz && <Welcome paid={paid} onDone={onWelcomed} />}
        {asking && entry && !quiz && <Entry entry={entry} onDone={onEntered} />}
      </Suspense>
    </>
  );
}
