"use client";

// "Are you sure?" in the portal's own sheet, for the old tools: they asked in the browser's grey box, which looks like
// nothing else here and answers to a key that is still held. Draw `sheet` once, and wait for `sure(...)`.
import { useCallback, useRef, useState, type ReactNode } from "react";
import { kit } from "@/components/portal-kit/kit";
import ui from "./admin.module.css";
import { Sheet, useAsk } from "./client";
import op from "./opens.module.css";
import wide from "./wide.module.css";

export interface Question {
  title: string;
  say?: string;
  /** What the press does, in the words of the button. */
  yes: string;
  /** It ends, takes away or deletes: its button is red, never the yellow of a button that moves things on. */
  ends?: true;
}

export function useSure(): {
  /** True once he says yes, false when he leaves it. */
  sure: (q: Question) => Promise<boolean>;
  sheet: ReactNode;
  asking: boolean;
} {
  // the words stay while the sheet slides away
  const [q, setQ] = useState<Question | null>(null);
  const { asking, ask, shut, sure: read } = useAsk();
  // one answer to one question: a second press finds nobody waiting
  const waits = useRef<((yes: boolean) => void) | null>(null);
  const answer = useCallback(
    (yes: boolean) => {
      shut();
      waits.current?.(yes);
      waits.current = null;
    },
    [shut]
  );
  const no = useCallback(() => answer(false), [answer]);
  const sure = useCallback(
    (next: Question) =>
      new Promise<boolean>((done) => {
        waits.current?.(false);
        waits.current = done;
        setQ(next);
        ask();
      }),
    [ask]
  );
  const sheet = q && (
    <Sheet open={asking} close={no} title={q.title}>
      {q.say && <p className={ui.note}>{q.say}</p>}
      <div className={op.buttons}>
        <button
          type="button"
          className={`${kit.go} ${q.ends ? wide.endsIt : ""}`}
          onClick={() => read(() => answer(true))}
        >
          {q.yes}
        </button>
        <button type="button" className={kit.quiet} onClick={no}>
          Not now
        </button>
      </div>
    </Sheet>
  );
  return { sure, sheet, asking };
}
