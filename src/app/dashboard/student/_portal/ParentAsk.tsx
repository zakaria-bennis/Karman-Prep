"use client";

// A parent has asked to see this student's progress: said first, over whatever else would open by itself, so
// the parent is not left waiting on a line deep in Settings. It takes the screen the way a quiz does
// (play/quizUp.ts), and the welcome, the tour, the streak saver and the challenge wait for it. Not now leaves
// the request in Settings (SettingsPeople.tsx) and is not asked again in this tab. The name and the email are
// shown because only someone the student knows should be let in.
import { useEffect, useRef, useState } from "react";
import { actionAnswerParentClaim } from "@/lib/portal/settings-actions";
import type { StudentClaim } from "@/lib/parent/invites";
import kit from "@/components/portal-kit/kit.module.css";
import lib from "./library.module.css";
import { leaveScreen, takeScreen, useQuizUp } from "./play/quizUp";
import s from "./streakSaver.module.css";

const LATER = "kp-parent-later";
const putAway = (): string[] => {
  try {
    return (sessionStorage.getItem(LATER) ?? "").split(" ");
  } catch {
    return [];
  }
};

export default function ParentAsk({ claims }: { claims: StudentClaim[] }) {
  const quiz = useQuizUp();
  const me = useRef({});
  const card = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState<StudentClaim[]>([]);
  const [up, setUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const away = putAway();
    setLeft(claims.filter((c) => !away.includes(c.inviteId)));
  }, [claims]);

  const claim = left[0];
  useEffect(() => {
    // `quiz` is true while this has the screen itself
    if (claim && !up && !quiz && takeScreen(me.current)) setUp(true);
  }, [claim, up, quiz]);
  useEffect(() => {
    const mine = me.current;
    return () => leaveScreen(mine);
  }, []);

  const next = () => {
    setSaid(null);
    setLeft((l) => l.slice(1));
    if (left.length < 2) {
      leaveScreen(me.current);
      setUp(false);
    }
  };
  const later = () => {
    try {
      sessionStorage.setItem(LATER, [...putAway(), claim.inviteId].join(" "));
    } catch {
      // a private window may refuse storage: it simply asks again next time
    }
    next();
  };
  const latest = useRef(later);
  useEffect(() => {
    latest.current = said?.ok ? next : later;
  });
  useEffect(() => {
    if (!up) return;
    const from = document.activeElement as HTMLElement | null;
    card.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return latest.current();
      const all = card.current?.querySelectorAll<HTMLElement>("button:not(:disabled)");
      if (e.key !== "Tab" || !all?.length) return;
      const at = document.activeElement;
      const out = !card.current?.contains(at) || at === card.current;
      if (e.shiftKey ? out || at === all[0] : out || at === all[all.length - 1]) {
        e.preventDefault();
        all[e.shiftKey ? all.length - 1 : 0].focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      from?.focus({ preventScroll: true });
    };
  }, [up]);

  if (!up || !claim) return null;
  const answer = async (yes: boolean) => {
    if (busy) return;
    setBusy(true);
    const r = await actionAnswerParentClaim({
      inviteId: claim.inviteId,
      answer: yes ? "yes" : "no",
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setSaid({ ok: false, text: r?.error ?? "That didn't work. Try again." });
    if (!yes) return next();
    setSaid({ ok: true, text: `${claim.name} can now see your progress.` });
  };
  return (
    <div className={s.screen} role="dialog" aria-modal="true" aria-labelledby="parent-ask">
      {/* the card holds the focus only until the first Tab: it is no control, so it wears no ring */}
      <div
        ref={card}
        className={`${lib.glass} ${s.card}`}
        style={{ outline: "none" }}
        tabIndex={-1}
      >
        <h2 id="parent-ask">{said?.ok ? "Connected" : "Connect your parent?"}</h2>
        {said?.ok ? (
          <p role="status">{said.text}</p>
        ) : (
          <p>
            {claim.name} wants to see your progress.
            {claim.email && <small>{claim.email}</small>}
            <small>Only say yes if you know them.</small>
          </p>
        )}
        {said && !said.ok && (
          <p className={s.error} role="alert">
            {said.text}
          </p>
        )}
        <div className={s.pair}>
          {said?.ok ? (
            <button type="button" className={`${kit.go} ${s.keep}`} onClick={next}>
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                className={`${kit.go} ${s.keep}`}
                disabled={busy}
                onClick={() => void answer(true)}
              >
                Connect
              </button>
              <button
                type="button"
                className={`${kit.quiet} ${s.keep}`}
                disabled={busy}
                onClick={() => void answer(false)}
              >
                Don&rsquo;t connect
              </button>
              <button type="button" className={s.later} disabled={busy} onClick={later}>
                Not now
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
