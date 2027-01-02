"use client";

// The placard a parent watches a past session in, opened from the list of past sessions (Schedule.tsx).
import { Recording } from "@/app/dashboard/student/_portal/Recording";
import { kit } from "@/components/portal-kit/kit";
import { dayWord, timeOf } from "./bits";
import { useParent, type WatchAsk } from "./context";
import { Placard } from "./Placard";
import styles from "./styles";

export function WatchSheet({ ask, onClose }: { ask: WatchAsk | null; onClose: () => void }) {
  const { child } = useParent();
  const session = child?.past.find((s) => s.id === ask?.sessionId);
  const title = session ? `${dayWord(session.startsAt)}, ${timeOf(session.startsAt)}` : "";
  return (
    <Placard open={!!session?.recording} onClose={onClose} labelledBy="watch-title" wide>
      {session?.recording && (
        <>
          <h2 id="watch-title" className={styles.sheetTitle}>
            {title}
          </h2>
          <Recording of={session.recording} name={title} />
          <div className={`${styles.sheetRow} ${styles.rowClose}`}>
            <button type="button" className={kit.quiet} onClick={onClose}>
              Close
            </button>
          </div>
        </>
      )}
    </Placard>
  );
}
