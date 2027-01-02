"use client";

// A score report on Today: real or fake, with a moment to undo it.
import { kit } from "@/components/portal-kit/kit";
import { Held, useHeld } from "../_portal/held";
import { saveLate } from "../_portal/late";
import ui from "../_portal/admin.module.css";
import op from "../_portal/opens.module.css";
import { settleNeed } from "../today-actions";
import { Facts } from "./Facts";
import { Problem, useSettle, type Done, type Of } from "./settle";

export function ScoreBody({ need, onGone }: { need: Of<"score">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const judge = (verdict: "real" | "fake", left: boolean) => {
    const how = {
      do: "score" as const,
      reportId: need.reportId,
      verdict,
      shownTotal: need.total,
    };
    if (left)
      void saveLate(
        settleNeed({ id: need.id, title: need.title, how }),
        `A score report was not marked ${verdict}.`
      );
    else settle(how, `Marked ${verdict}.`);
  };
  const { held, hold, undo } = useHeld<"real" | "fake">(judge);
  return (
    <>
      <Facts facts={need.facts} />
      {!need.link && <p className={ui.note}>The report itself could not be opened.</p>}
      {held ? (
        <Held words={`Marked ${held}`} onUndo={undo} />
      ) : (
        <div className={op.buttons}>
          <button
            type="button"
            className={kit.go}
            disabled={busy !== null}
            onClick={() => hold("real")}
          >
            It&rsquo;s real
          </button>
          <button
            type="button"
            className={kit.quiet}
            disabled={busy !== null}
            onClick={() => hold("fake")}
          >
            It&rsquo;s fake
          </button>
          {need.link && (
            <a className={kit.quiet} href={need.link} target="_blank" rel="noreferrer">
              See the report
            </a>
          )}
        </div>
      )}
      <Problem>{problem}</Problem>
    </>
  );
}
