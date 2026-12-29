"use client";

// Account, made of the student Settings' controls (settingsControls.tsx, settings.module.css): the
// tutor, light or dark, and signing out at the left; at the right, for a Karman tutor, what is set up
// once: the calendar students book from (Cal.com), the bank pay goes to (Stripe), and their own Zoom,
// email and notetaker (AccountLinks.tsx). On a phone this is the profile picture at the end of the
// bar, so Pay is reached from here too. The one gold button is the first thing still to set up.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { SkySwitch } from "@/components/shared/SkySwitch";
import { Group, Pick, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import kit from "@/components/portal-kit/kit.module.css";
import { AccountLinks } from "./AccountLinks";
import { AppleCalendar } from "./AppleCalendar";
import { actionAccount, type AccountState } from "./actions";
import { Chev, Head } from "./Bits";
import { CalendarLink } from "./CalendarLink";
import { pickCalEventTypeAction } from "./booking-actions";
import type { Go } from "./go";
import {
  actionGetExpressDashboardLink,
  actionRefreshAccountStatus,
  actionStartOnboarding,
} from "./payment-actions";
import { returnNotice } from "./returnNotice";
import { Face, useTutor } from "./tutorData";
import s from "./account.module.css";
import t from "./tutor.module.css";

export default function Account({
  dark,
  onDark,
  onGo,
  onTour,
  pane,
}: {
  dark: boolean;
  onDark: (dark: boolean) => void;
  onGo: Go;
  /** Start the first-visit tour; absent once it has been taken. */
  onTour?: () => void;
  /** A design being chosen, in place of the right side (src/app/dev/tutor-setup). */
  pane?: ReactNode;
}) {
  const data = useTutor();
  const { signOut, leaving } = useSignOut();
  const [acct, setAcct] = useState<AccountState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ at: "cal" | "pay"; text: string } | null>(null);
  const staff = data.kind === "staff";
  // back from connecting an account: say a failure once, beside what failed, with the portal's
  // existing words; the said parameter is then dropped from the address (no new history entry), so a
  // reload does not say it again
  const [notice, setNotice] = useState<{ cal: string | null; link: string | null }>({
    cal: null,
    link: null,
  });
  /** Back from Zoom, Gmail or Outlook: open on those. */
  const [toLinks, setToLinks] = useState(false);
  useEffect(() => {
    const back = returnNotice(window.location.search, window.location.pathname);
    if (back.openLinks) setToLinks(true);
    if (back.cal || back.link) setNotice({ cal: back.cal, link: back.link });
    if (back.cleaned) window.history.replaceState(window.history.state, "", back.cleaned);
  }, []);
  // a failed read says so, with a way to try again, instead of leaving the rows empty for good
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    // back from Stripe's setup: its own answer is read first, so a finished one never says "Finish setup"
    const fromStripe = new URLSearchParams(window.location.search).get("payouts") === "back";
    const asked = fromStripe
      ? actionRefreshAccountStatus().then(actionAccount, actionAccount)
      : actionAccount();
    asked.then(
      (r) => (r.ok ? setAcct(r.value) : setFailed(true)),
      () => setFailed(true)
    );
  }, []);
  useEffect(() => {
    if (staff) load();
  }, [staff, load]);

  const open = async (key: string, job: () => Promise<{ url: string }>) => {
    setBusy(key);
    setError(null);
    try {
      window.location.assign((await job()).url);
    } catch {
      setError({ at: "pay", text: "Stripe didn't open. Try again in a moment." });
      setBusy(null);
    }
  };
  const pick = async (eventTypeId: number) => {
    setBusy("cal");
    setError(null);
    const saved = await pickCalEventTypeAction({ eventTypeId }).then(
      () => true,
      () => false
    );
    if (!saved) setError({ at: "cal", text: "That didn't save. Try again." });
    const r = await actionAccount().catch(() => null);
    if (r?.ok) setAcct(r.value);
    setBusy(null);
  };
  // the row keeps its place while it is read
  const waiting = failed ? (
    <button type="button" className={kit.quiet} onClick={load}>
      Try again
    </button>
  ) : null;
  const calDone = !!acct?.cal.connected && !acct.cal.pick;
  // connected, but with nothing to choose from: connecting again reads Cal.com afresh
  const calEmpty = !!acct?.cal.pick && acct.cal.types.length === 0;

  return (
    <div className={t.page}>
      <Head title="Account" />
      <div className={`${lib.library} ${settings.settings} ${s.account}`}>
        <div className={settings.side}>
          <section className={`${lib.glass} ${settings.me}`} aria-label="You">
            <span aria-hidden="true">
              <Face name={data.name} size={48} />
            </span>
            <b>{data.name}</b>
            <small>{staff ? "Karman tutor" : "Tutor plan"}</small>
          </section>
          <Group>
            <Row name={dark ? "Dark" : "Light"}>
              <SkySwitch dark={dark} onDark={onDark} />
            </Row>
            {/* what a phone's bar has no room for */}
            {(staff ? (["pay"] as const) : (["homework", "code"] as const)).map((page) => (
              <button key={page} type="button" className={s.to} onClick={() => onGo({ page })}>
                <b>{{ pay: "Pay", homework: "Homework", code: "Code" }[page]}</b>
                <Chev />
              </button>
            ))}
            {onTour && (
              <button type="button" className={s.to} onClick={onTour}>
                <b>Take the tour</b>
                <Chev />
              </button>
            )}
          </Group>
          <button
            type="button"
            className={`${lib.glass} ${settings.out}`}
            disabled={leaving}
            onClick={signOut}
          >
            {leaving ? "Signing out" : "Sign out"}
          </button>
        </div>
        {pane && <div className={settings.pane}>{pane}</div>}
        {staff && !pane && (
          <div className={settings.pane}>
            <Group title="Booking">
              <Row
                name="Cal.com"
                note={
                  failed
                    ? "This didn't load. Check the connection and try again."
                    : calDone
                      ? (acct.cal.title ?? "Connected")
                      : calEmpty
                        ? "No event to book was found in your Cal.com. Make one there, then connect again."
                        : "Students book the times open on your calendar"
                }
              >
                {!acct ? (
                  waiting
                ) : !acct.cal.connected || calEmpty ? (
                  <a
                    className={kit.go}
                    // while an admin only views as the tutor there is nothing to connect
                    href={data.readOnly ? undefined : "/api/cal/oauth/start"}
                    // without an href a screen reader reads plain text: still a link, disabled
                    role={data.readOnly ? "link" : undefined}
                    aria-disabled={data.readOnly || undefined}
                  >
                    Connect
                  </a>
                ) : calDone ? (
                  <b>Open for booking</b>
                ) : null}
              </Row>
              {acct?.cal.connected && acct.cal.types.length > 0 && (
                <fieldset className={s.events} disabled={busy !== null || data.readOnly}>
                  <legend>Which event is the Karman session?</legend>
                  <Pick
                    label="Which event is the Karman session?"
                    value={null}
                    options={acct.cal.types.map((e) => ({ value: String(e.id), label: e.title }))}
                    onChange={(v) => v && void pick(Number(v))}
                  />
                </fieldset>
              )}
              {notice.cal && <Say tone="problem">{notice.cal}</Say>}
              {error?.at === "cal" && <Say tone="problem">{error.text}</Say>}
            </Group>
            <Group title="Payouts">
              <Row
                name="Stripe"
                note={
                  failed
                    ? "This didn't load. Check the connection and try again."
                    : acct?.payouts.enabled
                      ? "Your bank is set up"
                      : "Pays you to your bank"
                }
              >
                {!acct ? (
                  waiting
                ) : acct.payouts.enabled ? (
                  <button
                    type="button"
                    className={kit.quiet}
                    disabled={busy !== null || data.readOnly}
                    onClick={() => void open("dash", actionGetExpressDashboardLink)}
                  >
                    {busy === "dash" ? "Opening" : "Open Stripe"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={calDone ? kit.go : kit.quiet}
                    disabled={busy !== null || data.readOnly}
                    onClick={() => void open("start", actionStartOnboarding)}
                  >
                    {busy === "start"
                      ? "Opening"
                      : acct.payouts.account
                        ? "Finish setup"
                        : "Set up payouts"}
                  </button>
                )}
              </Row>
              {error?.at === "pay" && <Say tone="problem">{error.text}</Say>}
            </Group>
            <AppleCalendar />
            <AccountLinks notice={notice.link} here={toLinks} />
          </div>
        )}
        {!staff && !pane && (
          <div className={settings.pane}>
            <CalendarLink />
            <AppleCalendar />
            <AccountLinks notice={notice.link} here={toLinks} zoomOnly />
          </div>
        )}
      </div>
    </div>
  );
}
