"use client";

// What lies over the portal now and then: the late-night offer of music (MusicOffer.tsx), the
// Upgrade sheet a locked thing opens (Upgrade.tsx), a new student's first welcome (Welcome.tsx) and,
// after it, a Cohort or Private student's way in (Entry.tsx: the score report or the placement exam).
// The music waits while either is up.
import { useEffect, useState } from "react";
import Entry, { entryPutAway } from "./Entry";
import MusicOffer from "./MusicOffer";
import { usePortalData } from "./portalData";
import Upgrade from "./Upgrade";
import Welcome from "./Welcome";

export function ShellOverlays({
  welcome,
  paid,
  offer,
  onWelcomed,
}: {
  welcome: boolean;
  /** The student has just paid (?welcome=1): the welcome celebrates. */
  paid: boolean;
  /** Counts each time the design page asks for the music offer again. */
  offer: number;
  onWelcomed: () => void;
}) {
  const entry = usePortalData()?.entry ?? null;
  const [entering, setEntering] = useState(false);
  // read after the page is in the browser: whether it was put away is kept in the tab
  useEffect(() => setEntering(!!entry && !entry.done && !entryPutAway()), [entry]);
  const asking = entering && !welcome;
  return (
    <>
      {!welcome && !asking && <MusicOffer key={offer} force={offer > 0} />}
      <Upgrade />
      {welcome && <Welcome paid={paid} onDone={onWelcomed} />}
      {asking && entry && <Entry entry={entry} onDone={() => setEntering(false)} />}
    </>
  );
}
