"use client";

// The emails that wait for his yes. A row is when it goes and its subject, with its switch beside it; it opens to
// the email itself.
import { useEffect, useState } from "react";
import { Row as Line, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { Panel, kit } from "@/components/portal-kit/kit";
import type { EmailGroup, SwitchedEmail, TimedEmail } from "@/lib/admin/portal/emails";
import PageTabs from "../_portal/PageTabs";
import { Follows, OpenList, OpenRow, usePress, useSwitches } from "../_portal/opens";
import ui from "../_portal/admin.module.css";
import AllOn from "./AllOn";
import { seeEmail, sendMeEmail, switchEmail } from "./actions";
import { turnAllOn } from "./all-on-action";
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
  const off = [...groups.flatMap((g) => g.emails), ...timed].filter((m) => !on[m.id]);
  /** One save for all of them: each switch shows at once, and goes back if it is refused. */
  const turnAll = () => {
    let save: ReturnType<typeof turnAllOn> | undefined;
    for (const m of off) flip(m.id, true, () => (save ??= turnAllOn()));
  };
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
      <AllOn
        off={off.length}
        held={off.filter((m) => "held" in m && m.held).length}
        turn={turnAll}
      />
      {problem && <Say tone="problem">{problem}</Say>}
      {timed.some((m) => m.to === to) && (
        <Panel title="By the clock">
          <div className={`${settings.settings} ${e.clock}`}>
            {timed
              .filter((m) => m.to === to)
              .map((m) => (
                <Line key={m.id} name={m.name} note={m.note}>
                  <Toggle on={!!on[m.id]} onChange={(v) => turn(m.id, v)} label={m.name} />
                </Line>
              ))}
          </div>
        </Panel>
      )}
      {groups
        .filter((g) => g.to === to)
        .map((g) => (
          <Follows key={`${g.to} ${g.name}`}>
            <Panel title={g.name}>
              <OpenList label={g.name}>
                {g.emails.map((m, i) => (
                  <Row key={m.id} m={m} i={i} on={!!on[m.id]} turn={(v) => turn(m.id, v)} />
                ))}
              </OpenList>
            </Panel>
          </Follows>
        ))}
    </div>
  );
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
        sandbox=""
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
