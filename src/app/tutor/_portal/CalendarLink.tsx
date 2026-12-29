"use client";

// An outside tutor's own calendar (founder, 2026-12-28): connected once, every session they add, move or cancel
// shows in it by itself. On Account: Connect, which account it is, Disconnect, or Connect again. On Schedule: one
// small line. Neither shows until a calendar is set up on the server (src/lib/tutor-calendar/).
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Group, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import type { CalendarName } from "@/lib/tutor-portal/types";
import { actionDisconnectCalendar } from "./calendar-actions";
import type { Go } from "./go";
import { useTutor } from "./tutorData";
import s from "./calendar.module.css";

const NAME: Record<CalendarName, string> = { google: "Google Calendar", microsoft: "Outlook" };
const COMPANY: Record<CalendarName, string> = { google: "Google", microsoft: "Microsoft" };

/** What the way back from the sign-in said (api/tutor/calendar/[provider]/callback). */
const BACK: Record<string, { tone: "done" | "problem"; text: string }> = {
  done: {
    tone: "done",
    text: "Connected. Your coming sessions are on their way to your calendar.",
  },
  no: {
    tone: "problem",
    text: "It wasn't connected. A work or school account may need a yes from the people who run it.",
  },
  unticked: {
    tone: "problem",
    text: "It wasn't connected. Try again, and leave the calendar box ticked.",
  },
  failed: { tone: "problem", text: "It wasn't connected. Try again." },
};

/** Said once: the word is dropped from the address, so a reload doesn't say it again. */
function useWayBack() {
  const [said, setSaid] = useState<(typeof BACK)[string] | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const word = q.get("calendar");
    if (word === null) return;
    setSaid(BACK[word] ?? BACK.failed);
    q.delete("calendar");
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}`);
  }, []);
  return said;
}

function Connect({ to, again }: { to: CalendarName; again?: boolean }) {
  const { readOnly } = useTutor();
  return (
    <a
      className={again ? kit.go : kit.quiet}
      href={readOnly ? undefined : `/api/tutor/calendar/${to}/start`}
      // without an href a screen reader reads plain text: still a link, disabled
      role={readOnly ? "link" : undefined}
      aria-disabled={readOnly || undefined}
      aria-label={again ? undefined : `Connect ${NAME[to]}`}
    >
      {again ? "Connect again" : "Connect"}
    </a>
  );
}

export function CalendarLink() {
  const { calendar, readOnly } = useTutor();
  const router = useRouter();
  const back = useWayBack();
  const top = useRef<HTMLDivElement>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (back) top.current?.scrollIntoView?.({ block: "start" });
  }, [back]);
  if (!calendar) return null;
  const { linked, offered } = calendar;
  const asked = linked && linked.state !== "on" && linked.state !== "late";

  const disconnect = async () => {
    if (!linked) return;
    setBusy(true);
    setError(null);
    const r = await actionDisconnectCalendar({ provider: linked.provider }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "It wasn't disconnected. Check the connection.");
    setSure(false);
    router.refresh();
  };

  return (
    <div ref={top} className={s.place}>
      <Group title="Your calendar">
        {!linked &&
          offered.map((p) => (
            <Row
              key={p}
              name={NAME[p]}
              note={
                p === "microsoft"
                  ? "Microsoft asks for your whole calendar. Karman only uses the one it makes."
                  : undefined
              }
            >
              <Connect to={p} />
            </Row>
          ))}
        {linked && (
          <Row name={NAME[linked.provider]} note={linked.account ?? "Connected"}>
            {!sure && (
              <button
                type="button"
                className={kit.quiet}
                disabled={readOnly}
                onClick={() => setSure(true)}
              >
                Disconnect
              </button>
            )}
            {asked && !sure && offered.includes(linked.provider) && (
              <Connect to={linked.provider} again />
            )}
          </Row>
        )}
        {linked && sure ? (
          <div className={s.sure}>
            <p>
              {asked
                ? `Karman stops here. If the Karman calendar is still in ${NAME[linked.provider]}, delete it there.`
                : `The Karman calendar and everything in it leave ${NAME[linked.provider]}. Nothing changes in Karman.`}
            </p>
            <div>
              <button
                type="button"
                className={kit.danger}
                disabled={busy}
                onClick={() => void disconnect()}
              >
                Disconnect
              </button>
              <button
                type="button"
                className={kit.quiet}
                disabled={busy}
                onClick={() => setSure(false)}
              >
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <p className={s.about}>
            {linked
              ? "Your sessions are in a calendar named Karman. Change them in Karman, and it follows."
              : "Sessions you add, move or cancel show in your calendar on their own."}{" "}
            Karman reads nothing from your calendar.
          </p>
        )}
        {asked && !sure && (
          <Say tone="problem">
            {linked.state === "deleted"
              ? "The Karman calendar was deleted, so your sessions no longer show there. Connect again to bring it back."
              : `${COMPANY[linked.provider]} no longer lets Karman in, so your calendar stopped updating. Connect again.`}
          </Say>
        )}
        {linked?.state === "late" && (
          <Say>{`${COMPANY[linked.provider]} isn't answering, so your calendar is behind. Karman keeps trying.`}</Say>
        )}
        {error && <Say tone="problem">{error}</Say>}
        {back && !(asked && back.tone === "done") && <Say tone={back.tone}>{back.text}</Say>}
      </Group>
    </div>
  );
}

/** Schedule's one line. */
export function CalendarLine({ onGo }: { onGo: Go }) {
  const { calendar } = useTutor();
  if (!calendar) return null;
  const { linked, offered } = calendar;
  const to = () => onGo({ page: "account" });
  if (!linked)
    return (
      <p className={s.line}>
        <span>{`See these in ${offered.map((p) => NAME[p]).join(" or ")}.`}</span>
        <button type="button" onClick={to}>
          Connect
        </button>
      </p>
    );
  const fine = linked.state === "on" || linked.state === "late";
  return (
    <p className={s.line}>
      <span>
        {fine
          ? `These show in your ${NAME[linked.provider]}.`
          : `Your ${NAME[linked.provider]} stopped updating.`}
      </span>
      <button type="button" onClick={to}>
        {fine ? "Change" : "Connect again"}
      </button>
    </p>
  );
}
