"use client";

// What lies over the portal now and then: the Upgrade sheet a locked thing opens (Upgrade.tsx), a new
// student's first welcome (Welcome.tsx) and, after it, a Cohort or Private student's way in
// (Entry.tsx: the score report or the placement exam).
import Entry from "./Entry";
import { usePortalData } from "./portalData";
import Upgrade from "./Upgrade";
import Welcome from "./Welcome";

export function ShellOverlays({
  welcome,
  paid,
  onWelcomed,
  entering,
  onEntered,
}: {
  welcome: boolean;
  /** The student has just paid (?welcome=1): the welcome celebrates. */
  paid: boolean;
  onWelcomed: () => void;
  /** The way in is to be asked (Entry.tsx, useEntryAsk), once the welcome is done. */
  entering: boolean;
  onEntered: () => void;
}) {
  const entry = usePortalData()?.entry ?? null;
  const asking = entering && !welcome;
  return (
    <>
      <Upgrade />
      {welcome && <Welcome paid={paid} onDone={onWelcomed} />}
      {asking && entry && <Entry entry={entry} onDone={onEntered} />}
    </>
  );
}
