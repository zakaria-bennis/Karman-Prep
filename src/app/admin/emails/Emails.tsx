"use client";

// The emails that wait for his yes. A row is when it goes and its subject, with its switch beside it; it opens to
// the email itself.
import { useEffect, useState, type CSSProperties, type SyntheticEvent } from "react";
import { Row as Line, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { Panel, kit } from "@/components/portal-kit/kit";
import type { EmailGroup, SwitchedEmail, TimedEmail } from "@/lib/admin/portal/emails";
import PageTabs from "../_portal/PageTabs";
import { Follows, OpenList, OpenRow, usePress, useSwitches } from "../_portal/opens";
import ui from "../_portal/admin.module.css";
import { seeEmail, sendMeEmail, switchEmail } from "./actions";
import e from "./emails.module.css";

const TABS = [
  ["/admin/emails", "Students"],
  ["/admin/emails?to=parent", "Parents"],
  ["/admin/emails?to=tutor", "Tutors"],
] as const;
type Reader = EmailGroup["to"];

export default function Emails({
  groups,
  timed,
  to,
}: {
  groups: EmailGroup[];
  timed: TimedEmail[];
  to: Reader;
}) {
  const {
    at: on,
    problem,
    turn: flip,
  } = useSwitches<boolean>(
    Object.fromEntries([...groups.flatMap((g) => g.emails), ...timed].map((m) => [m.id, m.on]))
  );
  const turn = (id: string, next: boolean) => flip(id, next, () => switchEmail({ id, on: next }));
  const count = (r: Reader) => {
    const all = [
      ...groups.filter((g) => g.to === r).flatMap((g) => g.emails),
      ...timed.filter((m) => m.to === r),
    ];
    return `${all.filter((m) => !!on[m.id] && !("held" in m && m.held)).length} of ${all.length} on`;
  };
  const clock = timed.filter((m) => m.to === to);
  const mine = groups.filter((g) => g.to === to);
  const place = places([
    ...(clock.length ? [clock.length] : []),
    ...mine.map((g) => g.emails.length),
  ]);
  return (
    <div className={ui.stack}>
      <PageTabs
        label="Who gets them"
        here={to === "student" ? "/admin/emails" : `/admin/emails?to=${to}`}
        tabs={TABS}
      />
      <p className={e.count} aria-live="polite">
        {count(to)}
      </p>
      {problem && <Say tone="problem">{problem}</Say>}
      <div className={e.groups}>
        {clock.length > 0 && (
          <div style={place[0]}>
            <Panel title="By the clock">
              <div className={`${settings.settings} ${e.clock}`}>
                {clock.map((m) => (
                  <Line key={m.id} name={m.name} note={m.note}>
                    <Toggle on={!!on[m.id]} onChange={(v) => turn(m.id, v)} label={m.name} />
                  </Line>
                ))}
              </div>
            </Panel>
          </div>
        )}
        {mine.map((g, at) => (
          <div key={`${g.to} ${g.name}`} style={place[at + (clock.length ? 1 : 0)]}>
            <Follows>
              <Panel title={g.name}>
                <OpenList label={g.name}>
                  {g.emails.map((m, i) => (
                    <Row key={m.id} m={m} i={i} on={!!on[m.id]} turn={(v) => turn(m.id, v)} />
                  ))}
                </OpenList>
              </Panel>
            </Follows>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Where each group stands when there are two columns: under whichever is shorter so far. A group is a row of the grid
 *  for each email and one for its name (emails.module.css gives them that height). */
function places(sizes: number[]): CSSProperties[] {
  const down = [0, 0];
  return sizes.map((n) => {
    const side = down[0] <= down[1] ? 0 : 1;
    const from = down[side] + 1;
    down[side] += n + 1;
    return { "--side": side + 1, "--rows": `${from} / span ${n + 1}` } as CSSProperties;
  });
}

function Row({
  m,
  i,
  on,
  turn,
}: {
  m: SwitchedEmail;
  i: number;
  on: boolean;
  turn: (on: boolean) => void;
}) {
  return (
    <OpenRow
      id={m.id}
      i={i}
      title={m.when}
      detail={m.held ? `${m.subject} · Waits for a postal address` : m.subject}
      beside={
        <span className={`${settings.settings} ${e.switch}`}>
          <Toggle on={on} onChange={turn} label={`${m.when}: ${m.subject}`} />
        </span>
      }
    >
      {m.held && (
        <Say>
          This one advertises, and the law asks for a postal address in it. It doesn&apos;t go out,
          on or off, until Karman&apos;s address is set.
        </Say>
      )}
      <Email id={m.id} />
    </OpenRow>
  );
}

/** As tall as the letter in it, up to what the style allows. */
function fit({ currentTarget: frame }: SyntheticEvent<HTMLIFrameElement>) {
  const letter = frame.contentDocument?.documentElement;
  if (!letter) return;
  frame.style.height = "0";
  frame.style.height = letter.scrollHeight ? `${letter.scrollHeight}px` : "";
}

function Email({ id }: { id: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const { busy, problem, press } = usePress();
  useEffect(() => {
    void press("see", async () => {
      const r = await seeEmail({ id });
      if (r.ok) setHtml(r.html);
      return r;
    });
  }, [id, press]);
  return (
    <div className={e.open}>
      <iframe
        className={e.page}
        title="The email"
        srcDoc={html ?? ""}
        // no scripts run in it; its own origin is only so its height can be read
        sandbox="allow-same-origin"
        onLoad={fit}
        data-ready={html ? "" : undefined}
      />
      <div className={ui.actions}>
        <button
          type="button"
          className={kit.go}
          disabled={busy !== null}
          onClick={() =>
            press(
              "send",
              () => sendMeEmail({ id }),
              (m) => setSent(m ?? null)
            )
          }
        >
          {busy === "send" ? "Sending" : "Send it to me"}
        </button>
        {sent && <Say tone="done">{sent}</Say>}
        {problem && <Say tone="problem">{problem}</Say>}
      </div>
    </div>
  );
}
