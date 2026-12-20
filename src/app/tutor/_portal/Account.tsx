"use client";

// Account: light or dark, and for a Karman tutor the things set up once: the booking calendar
// students book from (Cal.com), where pay goes (Stripe), and their own Zoom, email and notetaker
// (AccountLinks.tsx). On a phone this is the profile picture
// at the end of the bar, so Pay is reached from here too.
import { useCallback, useEffect, useState } from "react";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { Pill } from "@/components/portal-kit/kit";
import { Chev, Head, Seg } from "./Bits";
import { actionAccount, type AccountState } from "./actions";
import { AccountLinks } from "./AccountLinks";
import { returnNotice } from "./returnNotice";
import { pickCalEventTypeAction } from "./booking-actions";
import { actionGetExpressDashboardLink, actionStartOnboarding } from "./payment-actions";
import type { Go } from "./go";
import { Face, useTutor } from "./tutorData";
import t from "./tutor.module.css";

export default function Account({
  dark,
  onDark,
  onGo,
  onTour,
}: {
  dark: boolean;
  onDark: (dark: boolean) => void;
  onGo: Go;
  /** Start the first-visit tour; absent once it has been taken. */
  onTour?: () => void;
}) {
  const data = useTutor();
  const { signOut, leaving } = useSignOut();
  const [acct, setAcct] = useState<AccountState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const staff = data.kind === "staff";
  const [tab, setTab] = useState<"you" | "links">("you");
  // back from connecting an account: open on the links after Zoom or email, and say a failure once,
  // with the portal's existing words; the said parameter is then dropped from the address (no new
  // history entry), so a reload does not say it again
  const [notice, setNotice] = useState<{ cal: string | null; link: string | null }>({
    cal: null,
    link: null,
  });
  useEffect(() => {
    const back = returnNotice(window.location.search, window.location.pathname);
    if (back.openLinks) setTab("links");
    if (back.cal || back.link) setNotice({ cal: back.cal, link: back.link });
    if (back.cleaned) window.history.replaceState(window.history.state, "", back.cleaned);
  }, []);
  // a failed read says so, with a way to try again, instead of leaving the cards loading for good
  const [acctFailed, setAcctFailed] = useState(false);
  const loadAcct = useCallback(() => {
    setAcctFailed(false);
    actionAccount().then(
      (r) => (r.ok ? setAcct(r.value) : setAcctFailed(true)),
      () => setAcctFailed(true)
    );
  }, []);
  useEffect(() => {
    if (staff) loadAcct();
  }, [staff, loadAcct]);
  const waiting = acctFailed ? (
    <div className={t.row}>
      <span className={t.rowText}>
        <span>This didn&apos;t load. Check the connection and try again.</span>
      </span>
      <button type="button" className={t.soft} onClick={loadAcct}>
        Try again
      </button>
    </div>
  ) : (
    <div className={t.skeleton} style={{ height: 48 }} />
  );

  const open = async (key: string, job: () => Promise<{ url: string }>) => {
    setBusy(key);
    setError(null);
    try {
      window.location.assign((await job()).url);
    } catch {
      setError("Stripe didn't open. Try again in a moment.");
      setBusy(null);
    }
  };

  return (
    <div className={t.page}>
      <Head title="Account" />
      {staff && (
        <Seg
          label="Show"
          options={[
            { id: "you", name: "You" },
            { id: "links", name: "Zoom, email and notes" },
          ]}
          value={tab}
          onChange={setTab}
        />
      )}
      {tab === "you" && (
        <div className={t.split}>
          <section className={t.glass} aria-label="You">
            <div className={t.row}>
              <Face name={data.first} size={44} />
              <span className={t.rowText}>
                <b>{data.name}</b>
                <span>{staff ? "Karman tutor" : "Tutor plan"}</span>
              </span>
            </div>
            <div className={t.row} style={{ justifyContent: "space-between" }}>
              <b>Look</b>
              <Seg
                label="Look"
                value={dark ? "dark" : "light"}
                onChange={(v) => onDark(v === "dark")}
                options={[
                  { id: "light", name: "Light" },
                  { id: "dark", name: "Dark" },
                ]}
              />
            </div>
            {onTour && (
              <button type="button" className={t.row} onClick={onTour}>
                <span className={t.rowText}>
                  <b>Take the tour</b>
                </span>
                <Chev />
              </button>
            )}
            {staff && (
              <button type="button" className={t.row} onClick={() => onGo({ page: "pay" })}>
                <span className={t.rowText}>
                  <b>Pay</b>
                </span>
                <Chev />
              </button>
            )}
          </section>
          {staff && (
            <section className={t.glass} aria-labelledby="booking">
              <h2 id="booking">Booking calendar</h2>
              {!acct ? (
                waiting
              ) : !acct.cal.connected ? (
                <>
                  <p className={t.mute} style={{ padding: "0 4px" }}>
                    Students book the times open on your Cal.com calendar.
                  </p>
                  <a
                    className={t.go}
                    // while an admin only views as the tutor there is nothing to connect
                    href={data.readOnly ? undefined : "/api/cal/oauth/start"}
                    // without an href a screen reader reads plain text: still a link, disabled
                    role={data.readOnly ? "link" : undefined}
                    aria-disabled={data.readOnly || undefined}
                  >
                    Connect Cal.com
                  </a>
                </>
              ) : acct.cal.types.length > 0 ? (
                <>
                  <p className={t.mute} style={{ padding: "0 4px" }}>
                    Which event is the Karman session?
                  </p>
                  {acct.cal.types.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={t.pick}
                      disabled={busy !== null || data.readOnly}
                      onClick={async () => {
                        setBusy("cal");
                        await pickCalEventTypeAction({ eventTypeId: e.id }).catch(() =>
                          setError("That didn't save. Try again.")
                        );
                        setBusy(null);
                        const r = await actionAccount();
                        if (r.ok) setAcct(r.value);
                      }}
                    >
                      <span className={t.rowText}>
                        <b>{e.title}</b>
                      </span>
                    </button>
                  ))}
                </>
              ) : (
                <div className={t.row}>
                  <span className={t.rowText}>
                    <b>Connected</b>
                    <span>{acct.cal.title ?? "Cal.com"}</span>
                  </span>
                  <Pill tone="good">Open for booking</Pill>
                </div>
              )}
              {/* last in its card, so the buttons above never move */}
              {notice.cal && (
                <p className={t.error} role="alert" style={{ padding: "0 4px" }}>
                  {notice.cal}
                </p>
              )}
            </section>
          )}
          {staff && (
            <section className={t.glass} aria-labelledby="payouts">
              <h2 id="payouts">Payouts</h2>
              {!acct ? (
                waiting
              ) : acct.payouts.enabled ? (
                <button
                  type="button"
                  className={t.soft}
                  disabled={busy !== null || data.readOnly}
                  onClick={() => open("dash", actionGetExpressDashboardLink)}
                >
                  {busy === "dash" ? "Opening" : "Open Stripe"}
                </button>
              ) : (
                <>
                  <p className={t.mute} style={{ padding: "0 4px" }}>
                    Pay goes to your bank through Stripe.
                  </p>
                  <button
                    type="button"
                    className={t.go}
                    disabled={busy !== null || data.readOnly}
                    onClick={() => open("start", actionStartOnboarding)}
                  >
                    {busy === "start"
                      ? "Opening"
                      : acct.payouts.account
                        ? "Finish setup"
                        : "Set up payouts"}
                  </button>
                </>
              )}
            </section>
          )}
        </div>
      )}
      {tab === "links" && notice.link && (
        <p className={t.error} role="alert" style={{ padding: "0 6px" }}>
          {notice.link}
        </p>
      )}
      {tab === "links" && <AccountLinks />}
      {error && (
        <p className={t.error} role="alert" style={{ padding: "0 6px" }}>
          {error}
        </p>
      )}
      <button
        type="button"
        className={t.soft}
        disabled={leaving}
        onClick={signOut}
        style={{ justifySelf: "start" }}
      >
        {leaving ? "Signing out" : "Sign out"}
      </button>
    </div>
  );
}
