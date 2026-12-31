"use client";

// "Payment link" on a contact's card (founder, 2026-12-30): after a call he picks the students, the hours, a
// discount and the first session, and the family pays on a page of their own. The price is the packages' own,
// added up (private-orders/price.ts); what shows here is worked out again on the server.
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import {
  ORDER_HOURS_MAX,
  ORDER_STUDENTS_MAX,
  orderPrice,
  type Off,
} from "@/lib/private-orders/price";
import { dollars } from "@/lib/schedule/hours-shared";
import ui from "../../_portal/admin.module.css";
import { op, usePress } from "../../_portal/opens";
import { endPaymentLink, mailPaymentLink, makePaymentLink } from "../link-actions";
import c from "./contact.module.css";

export interface MadeLink {
  id: string;
  url: string;
  /** "30 hours for Maya and Leo, $3,591" */
  what: string;
  /** "Works until January 6", "Paid January 3" */
  state: string;
  open: boolean;
}

const HOURS = ["10", "20", "30", "50"] as const;

function Choice({
  label,
  names,
  on,
  pick,
}: {
  label: string;
  names: readonly string[];
  on: string;
  pick: (name: string) => void;
}) {
  return (
    <div className={`${lib.filter} ${c.stages}`} role="group" aria-label={label}>
      {names.map((n) => (
        <button key={n} type="button" aria-pressed={n === on} onClick={() => pick(n)}>
          {n === on && <span className={lib.lens} />}
          <span>{n}</span>
        </button>
      ))}
    </div>
  );
}
const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className={ui.field}>
    <span>{label}</span>
    {children}
  </label>
);

export function PaymentLink({
  payer,
  links,
}: {
  payer: { name: string; email: string; phone: string | null };
  links: MadeLink[];
}) {
  const [making, setMaking] = useState(false);
  return (
    <div className={ui.stack}>
      {links.map((l) => (
        <Made key={l.id} link={l} name={payer.name.split(" ")[0]} />
      ))}
      {making || !links.some((l) => l.open) ? (
        <Make payer={payer} done={() => setMaking(false)} />
      ) : (
        <span className={op.buttons}>
          <button type="button" className={kit.quiet} onClick={() => setMaking(true)}>
            Make another
          </button>
        </span>
      )}
    </div>
  );
}

function Made({ link, name }: { link: MadeLink; name: string }) {
  const router = useRouter();
  const { busy, problem, press } = usePress();
  const [said, setSaid] = useState("");
  return (
    <div className={ui.stack}>
      {link.open && (
        <>
          <input
            className={ui.input}
            readOnly
            aria-label="The link"
            value={link.url}
            onFocus={(e) => e.currentTarget.select()}
          />
          <span className={op.buttons}>
            <button
              type="button"
              className={kit.go}
              onClick={() =>
                navigator.clipboard.writeText(link.url).then(
                  () => setSaid("Copied"),
                  () => setSaid("Press the link and copy it")
                )
              }
            >
              Copy
            </button>
            <button
              type="button"
              className={kit.quiet}
              aria-busy={busy === "mail" || undefined}
              onClick={() =>
                press(
                  "mail",
                  () => mailPaymentLink(link.id),
                  () => setSaid(`Sent to ${name}`)
                )
              }
            >
              Email it to {name}
            </button>
            <button
              type="button"
              className={kit.quiet}
              aria-busy={busy === "end" || undefined}
              onClick={() =>
                press(
                  "end",
                  () => endPaymentLink(link.id),
                  () => router.refresh()
                )
              }
            >
              Turn it off
            </button>
          </span>
        </>
      )}
      <p role="status">{said || `${link.what}. ${link.state}.`}</p>
      {problem && <Say tone="problem">{problem}</Say>}
    </div>
  );
}

function Make({
  payer,
  done,
}: {
  payer: { name: string; email: string; phone: string | null };
  done: () => void;
}) {
  const router = useRouter();
  const { busy, problem, press } = usePress();
  const [parent, setParent] = useState(payer.name);
  const [students, setStudents] = useState([{ name: "", email: "" }]);
  const [pack, setPack] = useState("20");
  const [other, setOther] = useState("");
  const [kind, setKind] = useState("%");
  const [cut, setCut] = useState("");
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const hours = Number(pack === "Other" ? other : pack);
  const less = Number(cut);
  const off: Off = !less
    ? null
    : kind === "%"
      ? { percent: less }
      : { cents: Math.round(less * 100) };
  const price = orderPrice(hours, off);
  const change = (i: number, patch: Partial<(typeof students)[number]>) =>
    setStudents((all) => all.map((s, at) => (at === i ? { ...s, ...patch } : s)));

  return (
    <form
      className={ui.stack}
      onSubmit={(e) => {
        e.preventDefault();
        void press(
          "make",
          () =>
            makePaymentLink({
              payer: { ...payer, name: parent },
              students,
              hours,
              off,
              first: day && time ? { day, time } : null,
            }),
          () => {
            done();
            router.refresh();
          }
        );
      }}
    >
      {/* the page is headed with the family's name, and the receipt carries the payer's */}
      {!payer.name.includes(" ") && (
        <Field label="Parent's first and last name">
          <input
            className={ui.input}
            value={parent}
            maxLength={80}
            onChange={(e) => setParent(e.target.value)}
          />
        </Field>
      )}
      {students.map((s, i) => (
        <div className={c.pair} key={i}>
          <Field label="Student">
            <input
              className={ui.input}
              value={s.name}
              maxLength={60}
              autoComplete="off"
              onChange={(e) => change(i, { name: e.target.value })}
            />
          </Field>
          <Field label="Email">
            <input
              className={ui.input}
              type="email"
              value={s.email}
              maxLength={254}
              autoComplete="off"
              onChange={(e) => change(i, { email: e.target.value })}
            />
          </Field>
        </div>
      ))}
      <span className={op.buttons}>
        {students.length < ORDER_STUDENTS_MAX && (
          <button
            type="button"
            className={kit.quiet}
            onClick={() => setStudents((all) => [...all, { name: "", email: "" }])}
          >
            Add a student
          </button>
        )}
        {students.length > 1 && (
          <button
            type="button"
            className={kit.quiet}
            onClick={() => setStudents((all) => all.slice(0, -1))}
          >
            Remove the last one
          </button>
        )}
      </span>
      <div className={ui.field}>
        <span>Hours</span>
        <div className={c.beside}>
          <Choice label="Hours" names={[...HOURS, "Other"]} on={pack} pick={setPack} />
          {pack === "Other" && (
            <input
              className={ui.input}
              type="number"
              min={1}
              max={ORDER_HOURS_MAX}
              inputMode="numeric"
              aria-label="How many hours"
              value={other}
              onChange={(e) => setOther(e.target.value)}
            />
          )}
        </div>
      </div>
      <div className={ui.field}>
        <span>Take off</span>
        <div className={c.beside}>
          <Choice label="Take off" names={["%", "$"]} on={kind} pick={setKind} />
          <input
            className={ui.input}
            type="number"
            min={0}
            step={kind === "%" ? 1 : 0.01}
            inputMode="decimal"
            aria-label="How much to take off"
            value={cut}
            placeholder="0"
            onChange={(e) => setCut(e.target.value)}
          />
        </div>
      </div>
      <div className={ui.field}>
        <span>First session, Central time</span>
        <div className={c.pair}>
          <input
            className={ui.input}
            type="date"
            aria-label="Day"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
          <input
            className={ui.input}
            type="time"
            aria-label="Time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
      </div>
      <div className={c.due}>
        <b aria-live="polite">{price ? dollars(price.due) : "$0"}</b>
        {price && price.cut > 0 ? <s>{dollars(price.list)}</s> : null}
        <button
          type="submit"
          className={kit.go}
          data-kind="main"
          disabled={!price || !!busy}
          aria-busy={busy === "make" || undefined}
        >
          Make the link
        </button>
      </div>
      {problem && <Say tone="problem">{problem}</Say>}
    </form>
  );
}
