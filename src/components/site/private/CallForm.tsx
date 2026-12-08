"use client";

// The free-call form (the Private tutoring page and /call): first and last name, an email, a phone number, and a time
// picked from the same day-and-time picker as the session demo. It sits straight on the landscape, in
// frosted-glass pills. Each field is checked when you leave it and again on the server (lead-actions.ts).
// Call times are kept in Central Time and shown in the visitor's own time zone, so nobody has to be told
// which zone it is; the request carries the Central time and the visitor's zone.
// If a plan's button was pressed above (PlanPicker.tsx), the plan's name goes along with the request.
import { track } from "@/lib/analytics/client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { submitLead } from "@/app/(site)/lead-actions";
import { Arrow } from "@/components/site/parts";
import { cleanName, formatPhone, okEmail, okName, okPhone } from "@/lib/marketing/lead-rules";
import FoxCheer, { Confetti } from "./FoxCheer";
import SlotPicker, {
  dayKey,
  fmtTime,
  sayTime,
  longDay,
  openHours,
  useCentralHour,
  useDays,
  type SlotWords,
} from "./SlotPicker";

type Field = "first" | "last" | "email" | "phone";

export interface CallWords extends SlotWords {
  first: string;
  last: string;
  phone: string;
  email: string;
  button: string;
  sending: string;
  /** One sentence, with {time} and {day} in it. */
  done: string;
  /** The one way on after a booked call: back to the site. */
  home: string;
  errors: Record<Field | "slot" | "server" | "network", string>;
}

const OK: Record<Field, (v: string) => boolean> = {
  first: okName,
  last: okName,
  phone: okPhone,
  email: okEmail,
};
const INPUT: Record<Field, Record<string, string | number>> = {
  first: {
    type: "text",
    autoComplete: "given-name",
    autoCapitalize: "words",
    autoCorrect: "off",
    spellCheck: "false",
    maxLength: 30,
  },
  last: {
    type: "text",
    autoComplete: "family-name",
    autoCapitalize: "words",
    autoCorrect: "off",
    spellCheck: "false",
    maxLength: 30,
  },
  phone: { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 17 },
  email: {
    type: "email",
    inputMode: "email",
    autoComplete: "email",
    autoCapitalize: "off",
    spellCheck: "false",
    maxLength: 254,
  },
};
// first name, last name, email, then the phone with its reason (founder, 2026-11-14)
const FIELDS: Field[] = ["first", "last", "email", "phone"];

/** The moment a Central-Time hour on a date happens, daylight saving included. */
function centralInstant(d: Date, h: number): Date {
  const noon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12));
  const central = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      hour: "numeric",
      hourCycle: "h23",
    }).format(noon)
  );
  return new Date(noon.getTime() + (h - central) * 36e5);
}

/** What a signed-in visitor's account already knows, so the form starts with it filled in. */
export interface CallMe {
  first: string;
  last: string;
  email: string;
}

export default function CallForm({
  w,
  today,
  me,
  plan: chosen = "",
  after,
}: {
  /** In a pop-up (the plan-finder): the one way on after a booked call closes it, instead of going
   *  back to the home page. */
  after?: { label: string; onClick: () => void };
  w: CallWords;
  today: string;
  /** Signed in: the name and email are already there (never asked twice). */
  me?: CallMe | null;
  /** The package already chosen on the way here ("Private 20"), sent along with the request. */
  plan?: string;
}) {
  const days = useDays(today);
  const nowHour = useCentralHour();
  // open on tomorrow: today's hours are only known once the page is up, and may all be gone
  const first = days.slice(1).find((d) => openHours(d, "calls").length) ?? days[1];
  const [day, setDay] = useState(first);
  const [hour, setHour] = useState<number | null>(null);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [banner, setBanner] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  // the visitor's zone is only known in the browser; until then times read as Central, as the server drew them
  const [local, setLocal] = useState(false);
  const plan = useRef(chosen);
  const form = useRef<HTMLFormElement>(null);
  const doneBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    track("form_step", { form: "call", step: "book", kind: "view" });
    setLocal(true);
    const on = (e: Event) => (plan.current = String((e as CustomEvent).detail ?? ""));
    window.addEventListener("karman:plan", on);
    return () => window.removeEventListener("karman:plan", on);
  }, []);
  useEffect(() => {
    if (done) doneBox.current?.focus();
  }, [done]);

  const timeLabel = (d: Date, h: number) =>
    sayTime(
      local
        ? centralInstant(d, h)
            .toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
            .toLowerCase()
        : fmtTime(h)
    );
  const dayLabel = (d: Date, h: number) =>
    local
      ? centralInstant(d, h).toLocaleDateString([], {
          weekday: "long",
          month: "long",
          day: "numeric",
        })
      : longDay(d);
  const check = (k: Field, v: string) =>
    setErrors((e) => ({ ...e, [k]: OK[k](v) ? "" : w.errors[k] }));
  const when = hour === null ? "" : `${dayLabel(day, hour)}, ${timeLabel(day, hour)}`;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (sending || !form.current) return;
    const data = Object.fromEntries(
      [...new FormData(form.current).entries()].map(([k, v]) => [k, String(v)])
    );
    const found: Record<string, string> = {};
    for (const k of FIELDS) if (!OK[k](data[k] ?? "")) found[k] = w.errors[k];
    if (hour === null || (nowHour !== null && dayKey(day) === dayKey(days[0]) && hour <= nowHour))
      found.slot = w.errors.slot;
    setErrors(found);
    const bad = FIELDS.find((k) => found[k]);
    const gap = bad ?? (found.slot ? "slot" : null);
    if (gap) track("form_step", { form: "call", step: "book", kind: "error", field: gap });
    // the first problem in Tab order takes focus: the calendar comes before the fields. No time picked:
    // the first open time (or, on a full day, the day strip) takes focus, and the message under the
    // calendar is read out
    // (two lookups: one selector list would match in page order, and the day strip comes first)
    if (found.slot)
      return (
        form.current.querySelector<HTMLElement>(".sp-times [role=radio]") ??
        form.current.querySelector<HTMLElement>(".sp-days [aria-checked=true]")
      )?.focus();
    if (bad) return form.current.querySelector<HTMLElement>(`[name="${bad}"]`)?.focus();
    setBanner("");
    setSending(true);
    let result: Awaited<ReturnType<typeof submitLead>> | null = null;
    try {
      result = await submitLead("call", {
        ...data,
        // the request carries one name, as it always has
        name: `${data.first.trim()} ${data.last.trim()}`,
        slot: `${dayKey(day)} ${fmtTime(hour as number)}`,
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? "",
        plan: plan.current,
      });
    } catch {
      result = null;
    }
    setSending(false);
    if (!result) return setBanner(navigator.onLine ? w.errors.server : w.errors.network);
    if (!result.ok) {
      if ("fields" in result) {
        for (const k of Object.keys(result.fields))
          track("form_step", { form: "call", step: "book", kind: "error", field: k });
        // the server checks one name: its message goes to the first name
        const { name, ...rest } = result.fields as Record<string, string>;
        return setErrors(name ? { ...rest, first: name } : rest);
      }
      return setBanner(w.errors.server);
    }
    track("form_step", { form: "call", step: "book", kind: "next" });
    setDone(true);
  }

  if (done)
    return (
      <div className="cf cf-done" id="call" tabIndex={-1} ref={doneBox} role="status">
        <Confetti />
        <FoxCheer />
        <h3>
          {hour === null
            ? ""
            : w.done.replace("{time}", timeLabel(day, hour)).replace("{day}", dayLabel(day, hour))}
        </h3>
        {/* a call is booked, nothing is bought: the way on is back to the site, never into a portal
            (founder, 2026-11-26) */}
        {after ? (
          <button type="button" className="btn" onClick={after.onClick}>
            <span className="lb">{after.label}</span>
          </button>
        ) : (
          <a className="btn" href="/">
            <span className="lb">{w.home}</span>
            <span className="go">
              <Arrow />
            </span>
          </a>
        )}
      </div>
    );

  return (
    <form className="cf" id="call" noValidate ref={form} onSubmit={onSubmit}>
      {/* the calendar comes first in the code, as it does on a phone (where it sits above the fields), so
          Tab goes down the page; on a laptop the grid puts it in the right-hand column */}
      <div className="cf-when">
        <SlotPicker
          days={days}
          kind="calls"
          day={day}
          hour={hour}
          onDay={(d) => {
            setDay(d);
            setHour(null);
          }}
          onHour={(h) => {
            setHour(h);
            setErrors((e) => ({ ...e, slot: "" }));
          }}
          w={w}
          timeLabel={timeLabel}
        />
        {/* the time picked reads under the calendar, where the slot's message goes too */}
        <p className="cf-sum" aria-live="polite">
          {when}
        </p>
        {errors.slot ? (
          <p className="cf-msg" id="call-slot-msg" role="alert">
            {errors.slot}
          </p>
        ) : null}
      </div>
      <div className="cf-fields">
        {FIELDS.map((k) => (
          <div className="cf-field" key={k}>
            {/* the field's name sits inside the pill and rises as it is typed in, so it is never lost */}
            <label className="cf-pill" data-bad={errors[k] ? true : undefined}>
              <input
                name={k}
                placeholder=" "
                defaultValue={k === "phone" ? undefined : me?.[k] || undefined}
                aria-invalid={errors[k] ? true : undefined}
                aria-describedby={errors[k] ? `call-${k}-msg` : undefined}
                onBlur={(e) => {
                  if (!e.target.value) return;
                  check(k, e.target.value);
                  if (!OK[k](e.target.value))
                    track("form_step", { form: "call", step: "book", kind: "error", field: k });
                }}
                onChange={(e) => {
                  if (k === "phone") e.target.value = formatPhone(e.target.value);
                  if (k === "first" || k === "last") e.target.value = cleanName(e.target.value);
                  // a message goes the moment its field is put right; none appears while typing
                  if (errors[k] && OK[k](e.target.value)) check(k, e.target.value);
                }}
                {...INPUT[k]}
              />
              <span>{w[k]}</span>
            </label>
            {errors[k] ? (
              <p className="cf-msg" id={`call-${k}-msg`} role="alert">
                {errors[k]}
              </p>
            ) : null}
          </div>
        ))}
      </div>
      {/* a field people never see or reach: bots fill it, the server drops what they send */}
      <input
        className="k-trap"
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        defaultValue=""
      />
      <div className="cf-end">
        {banner ? (
          <p className="cf-msg" role="alert">
            {banner}
          </p>
        ) : null}
        <button className="btn" type="submit" aria-busy={sending || undefined}>
          <span className="lb">{sending ? w.sending : w.button}</span>
          <span className="go">
            <Arrow />
          </span>
        </button>
      </div>
    </form>
  );
}
