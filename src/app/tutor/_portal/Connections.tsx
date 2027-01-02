"use client";

// Connections in Account (founder, 2026-12-29: his pick of three, "option A"): every service in one list, whose
// it is, whether it works and when it was last checked. One that broke is tinted red and says what is wrong in
// as few words as it takes, with the button that mends it. A line never says what the one beside it says.
import { useEffect, useRef, useState } from "react";
import { Group, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import kit from "@/components/portal-kit/kit.module.css";
import { SERVICE_NAME, type Connection, type Service } from "@/lib/tutor-connections/health";
import { CONNECT } from "@/lib/tutor-portal/zoom-setup";
import { actionDisconnectCalendar } from "./calendar-actions";
import { actionAppleLink, type AppleLink } from "./connection-actions";
import { Logo, Mark, type MarkState } from "./ConnectionMarks";
import { actionUnlink } from "./settings-actions";
import { useTutor } from "./tutorData";
import { seen, useConnections } from "./useConnections";
import type { Go } from "./go";
import { ZoomLink } from "./ZoomLink";
import { useWayBack } from "./wayBack";
import { useQuietRefresh } from "./useQuietRefresh";
import s from "./connections.module.css";

const STATE: Record<Exclude<Connection["health"], "off">, { word: string; mark: MarkState }> = {
  ok: { word: "Connected", mark: "on" },
  waiting: { word: "Waiting for Apple", mark: "later" },
  unsure: { word: "Couldn't check", mark: "later" },
  fix: { word: "Needs you", mark: "off" },
};
/** Connected, whether or not it works just now. */
const on = (c: Connection) => c.health !== "off";
/** What connecting it brings. */
const BRINGS: Record<Service, string> = {
  zoom: "Sends your transcripts",
  google: "Shows your sessions",
  microsoft: "Shows your sessions",
  apple: "Shows your sessions",
};
const NO = "That didn't work. Try again.";

function lineOf(c: Connection): string | null {
  if (c.health === "waiting" || c.health === "fix") return null;
  const when = c.checkedAt && seen(c.checkedAt);
  if (c.service === "apple") return when && `Apple last looked ${when}`;
  const checked = when && `${c.health === "unsure" ? "Last checked" : "Checked"} ${when}`;
  return [c.plan === "paid" && "Paid plan", checked].filter(Boolean).join(". ");
}

type Asked = { service: Service; what: "off" | "reset" };

export function Connections({
  notice,
  here,
  onGo,
}: {
  /** Why connecting Zoom, Gmail or Outlook mail failed, back from it. */
  notice: string | null;
  /** Back from connecting one: open on these. */
  here: boolean;
  onGo: Go;
}) {
  const { readOnly } = useTutor();
  const { all, checking, check } = useConnections();
  const mounted = useMounted();
  const refresh = useQuietRefresh();
  const back = useWayBack();
  const top = useRef<HTMLDivElement>(null);
  const [link, setLink] = useState<AppleLink>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  useEffect(() => {
    if (here || back) top.current?.scrollIntoView?.({ block: "start" });
  }, [here, back]);
  // what went wrong is said even when the list could not be read
  const listed = all.some((c) => c.service === "zoom");

  const run = async (job: () => Promise<{ ok: true } | { ok: false; error: string }>) => {
    setBusy(true);
    setSaid(null);
    const r = await job().catch(() => ({ ok: false as const, error: NO }));
    setBusy(false);
    if (!r.ok) return setSaid({ tone: "problem", text: r.error });
    setAsked(null);
    refresh();
  };
  const apple = (what: "show" | "reset" | "off") =>
    run(async () => {
      const r = await actionAppleLink({ do: what });
      if (r.ok) setLink(r.value);
      return r;
    });
  const off = (service: Service) =>
    service === "apple"
      ? apple("off")
      : run(() =>
          service === "zoom"
            ? actionUnlink({ service })
            : actionDisconnectCalendar({ provider: service })
        );
  const copy = () =>
    navigator.clipboard.writeText(link!.copy).then(
      () => setSaid({ tone: "done", text: "Copied" }),
      () => setSaid({ tone: "problem", text: "It wasn't copied. Try again." })
    );

  const first =
    all.find((c) => c.fix) ?? (all.some(on) ? null : all.find((c) => c.health === "off"));
  const main = (c: Connection) => (c === first ? kit.go : kit.quiet);
  /** To the service: its sign-in here, its own pages beside this one. */
  const go = (c: Connection, label: string, href: string) => (
    <a
      className={main(c)}
      href={readOnly ? undefined : href}
      // without an href a screen reader reads plain text: still a link, disabled
      role={readOnly ? "link" : undefined}
      aria-disabled={readOnly || undefined}
      aria-label={label.startsWith("Connect") ? `${label}: ${SERVICE_NAME[c.service]}` : undefined}
      {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
    >
      {label}
    </a>
  );
  const small = (label: string, act: () => void) => (
    <button key={label} type="button" className={s.small} disabled={readOnly || busy} onClick={act}>
      {label}
    </button>
  );

  const under = (c: Connection) => {
    if (c.health === "off") return null;
    // already disconnected by the company: what is left to do is take it off the list
    const gone = c.fix?.label === "Connect again";
    const word = c.service === "apple" ? "Turn off" : gone ? "Remove" : "Disconnect";
    if (asked?.service === c.service) {
      const reset = asked.what === "reset";
      return (
        <div className={s.under}>
          <p>
            {reset
              ? "The old link stops working."
              : c.service === "zoom"
                ? "Your transcripts stop, so statuses won't be written from your sessions."
                : c.service === "apple" || c.health === "fix"
                  ? `If the Karman calendar is still in ${SERVICE_NAME[c.service]}, delete it there.`
                  : `This removes the Karman calendar from ${SERVICE_NAME[c.service]}.`}
          </p>
          <div className={s.acts}>
            <button
              type="button"
              className={kit.danger}
              disabled={busy}
              onClick={() => void (reset ? apple("reset") : off(c.service))}
            >
              {reset ? "Make a new link" : word}
            </button>
            <button
              type="button"
              className={kit.quiet}
              disabled={busy}
              onClick={() => setAsked(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className={s.under}>
        {c.fix && (
          <>
            <p>{c.fix.says}</p>
            <div className={s.acts}>{go(c, c.fix.label, c.fix.href)}</div>
          </>
        )}
        {c.service === "apple" && link && (
          <div className={s.acts}>
            <a className={kit.quiet} href={link.open}>
              Add to Apple Calendar
            </a>
          </div>
        )}
        <div className={s.smalls}>
          {c.service === "apple" &&
            (link
              ? [
                  small("Copy link", () => void copy()),
                  small("New link", () => setAsked({ service: "apple", what: "reset" })),
                ]
              : small("Show link", () => void apple("show")))}
          {small(word, () =>
            // already let go by Zoom: nothing more stops
            c.service === "zoom" && gone
              ? void off("zoom")
              : setAsked({ service: c.service, what: "off" })
          )}
        </div>
      </div>
    );
  };

  return (
    <div ref={top} className={s.place}>
      <Group>
        <div className={s.head}>
          <h2>Connections</h2>
          {all.some(on) && (
            <button type="button" className={kit.quiet} disabled={checking} onClick={check}>
              {checking ? "Checking" : "Check now"}
            </button>
          )}
        </div>
        {all.map((c) => {
          // how long ago it was seen is the reader's own clock's to say: its place is kept until then
          const line = !on(c) ? BRINGS[c.service] : mounted ? lineOf(c) : "\u00a0";
          return (
            <section
              key={c.service}
              className={s.row}
              data-health={c.health}
              aria-label={SERVICE_NAME[c.service]}
            >
              <Logo of={c.service} />
              <div className={s.who}>
                <b>{SERVICE_NAME[c.service]}</b>
                {c.account && <span>{c.account}</span>}
                {line && <small>{line}</small>}
              </div>
              {c.health !== "off" ? (
                <span className={s.state}>
                  <Mark state={STATE[c.health].mark} size={20} />
                  {STATE[c.health].word}
                </span>
              ) : c.service === "apple" ? (
                <button
                  type="button"
                  className={main(c)}
                  disabled={readOnly || busy}
                  onClick={() => void apple("show")}
                >
                  Turn on
                </button>
              ) : (
                go(
                  c,
                  "Connect",
                  c.service === "zoom" ? CONNECT : `/api/tutor/calendar/${c.service}/start`
                )
              )}
              {under(c)}
              {c.service === "zoom" && <ZoomLink />}
            </section>
          );
        })}
        {/* Zoom isn't offered here, or the list could not be read: the link they paste is still here */}
        {!listed && (
          <section className={s.row} aria-label="Zoom">
            <Logo of="zoom" />
            <div className={s.who}>
              <b>Zoom</b>
            </div>
            <ZoomLink />
          </section>
        )}
        {all.length > 0 && (
          <Row name="Setup">
            <button
              type="button"
              className={kit.quiet}
              onClick={() => onGo({ page: "account", setup: true })}
            >
              See steps
            </button>
          </Row>
        )}
        {[
          said,
          ...[notice, back?.text].map((t) => (t ? { tone: "problem" as const, text: t } : null)),
        ]
          .filter((x) => x !== null)
          .map((x) => (
            <Say key={x.text} tone={x.tone}>
              {x.text}
            </Say>
          ))}
      </Group>
    </div>
  );
}
