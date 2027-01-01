"use client";

// The free-call form (the Private tutoring page and /call): first and last name, an email, a phone number, and a time
// picked from the same day-and-time picker as the session demo. It sits straight on the landscape, in
// frosted-glass pills. Each field is checked when you leave it and again on the server (lead-actions.ts).
// Call times are kept in Central Time and shown in the visitor's own time zone, so nobody has to be told
// which zone it is; the request carries the Central time and the visitor's zone.
// If a plan's button was pressed above (PlanPicker.tsx), the plan's name goes along with the request.
import { track } from "@/lib/analytics/client";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { submitLead } from "@/app/(site)/lead-actions";
import { Arrow } from "@/components/site/parts";
import { okEmail, okName, okPhone } from "@/lib/marketing/lead-rules";
import { tidyName } from "@/lib/marketing/typed-name";
import { PHONE_INPUT, tidyPhone } from "@/lib/marketing/typed-phone";
import { keptForm } from "../live/kept";
import FoxCheer, { Confetti } from "./FoxCheer";
import SlotPicker, {
  dayKey,
  fmtTime,
  sayTime,
  longDay,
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
  /** How long the call takes and whose clock the times are on, with {zone} in it. */
  note: string;
  /** The one way on after a booked call: back to the site. */
  home: string;
  errors: Record<Field | "slot" | "server" | "many" | "network", string>;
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
  phone: PHONE_INPUT,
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

/** What is typed and picked, kept in this tab until it is sent, so a reload does not empty the form (the same
 *  way as the application to teach, ApplyForm.tsx). */
interface Kept {
  answers: Partial<Record<Field, string>>;
  /** The day picked (dayKey) and its Central hour. */
  day: string;
  hour: number | null;
}
const typed = keptForm<Kept>("karman-call");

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

/** "Eastern Time": the visitor's zone by name, or plain words where the browser has no name for it. */
function zoneName(): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "longGeneric" }).formatToParts();
    return parts.find((p) => p.type === "timeZoneName")?.value || "your local time";
  } catch {
    return "your local time";
  }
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
  const first = days[1];
  const [day, setDay] = useState(first);
  const [hour, setHour] = useState<number | null>(null);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [banner, setBanner] = useState("");
  const [sending, setSending] = useState(false);
  /** The same, known at once: a second press can come before the screen has changed. */
  const going = useRef(false);
  const [done, setDone] = useState(false);
  // the visitor's zone is only known in the browser; until then times read as Central, as the server drew them
  const [local, setLocal] = useState(false);
  const plan = useRef(chosen);
  const form = useRef<HTMLFormElement>(null);
  const doneBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    track("form_step", { form: "call", step: "book", kind: "view" });
    setLocal(true);
  }, []);
  // what they had typed and picked before a reload, put back
  useEffect(() => {
    const was = typed.read();
    for (const k of FIELDS) {
      const field = form.current?.elements.namedItem(k) as HTMLInputElement | null;
      if (field && was.answers?.[k]) field.value = was.answers[k];
    }
    const then = days.find((d) => dayKey(d) === was.day);
    if (!then) return;
    setDay(then);
    setHour(was.hour ?? null);
    // once, as the form opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const keepAnswers = () => {
    if (!form.current) return;
    const now = new FormData(form.current);
    typed.keep({
      answers: Object.fromEntries(FIELDS.map((k) => [k, String(now.get(k) ?? "")])),
    });
  };
  useEffect(() => {
    if (!done) return;
    // the form is gone and the page much shorter: Safari was left looking at the footer
    doneBox.current?.focus({ preventScroll: true });
    doneBox.current?.scrollIntoView?.({ block: "center", behavior: "instant" });
  }, [done]);

  const timeLabel = (d: Date, h: number) =>
    sayTime(
      local
        ? centralInstant(d, h)
            .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
            .toLowerCase()
        : fmtTime(h)
    );
  /** "Sat ", before a time that falls on another day where the visitor is: 11 pm Central is the next morning
   *  in London, and it stands under the Central day it was picked from. */
  const otherDay = (d: Date, h: number) => {
    if (!local) return "";
    const at = centralInstant(d, h);
    return at.getDate() === d.getUTCDate()
      ? ""
      : `${at.toLocaleDateString("en-US", { weekday: "short" })} `;
  };
  const dayLabel = (d: Date, h: number) =>
    local
      ? centralInstant(d, h).toLocaleDateString("en-US", {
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
    if (going.current || !form.current) return;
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
    if (bad) return form.current.querySelector<HTMLElement>(`[name="${bad}"]`)?.focus();
    // no time picked: the times' Tab stop (or, on a full day, the days strip's, which is never a full
    // day) takes focus, and the message under the calendar is read out. Two lookups: one selector list
    // would match in page order, and the day strip comes first
    if (found.slot)
      return (
        form.current.querySelector<HTMLElement>('.sp-times [role=radio][tabindex="0"]') ??
        form.current.querySelector<HTMLElement>('.sp-days [role=radio][tabindex="0"]')
      )?.focus();
    setBanner("");
    going.current = true;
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
    going.current = false;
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
      return setBanner(w.errors[result.error]);
    }
    track("form_step", { form: "call", step: "book", kind: "next" });
    typed.forget();
    setDone(true);
  }

  if (done)
    return (
      <div className="cf cf-done" id="call" tabIndex={-1} ref={doneBox} role="status">
        <Confetti />
        <FoxCheer />
        {/* right under the page's title on /call, so it is a second-level heading to a screen reader */}
        <h3 aria-level={2}>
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
    <form
      {...NEEDS_CODE}
      className="cf"
      id="call"
      noValidate
      ref={form}
      onSubmit={onSubmit}
      onChange={keepAnswers}
    >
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
                  if (k === "phone") tidyPhone(e.target, e.nativeEvent);
                  if (k === "first" || k === "last") tidyName(e.target, e.nativeEvent);
                  // a message goes the moment its field is put right; none appears while typing
                  if (errors[k] && OK[k](e.target.value)) check(k, e.target.value);
                }}
                onCompositionEnd={(e) => {
                  if (k === "first" || k === "last") tidyName(e.currentTarget);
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
      <div
        className="cf-when"
        role="group"
        aria-describedby={errors.slot ? "call-slot-msg" : undefined}
      >
        <SlotPicker
          days={days}
          day={day}
          hour={hour}
          onDay={(d) => {
            setDay(d);
            setHour(null);
            typed.keep({ day: dayKey(d), hour: null });
          }}
          onHour={(h) => {
            setHour(h);
            typed.keep({ day: dayKey(day), hour: h });
            setErrors((e) => ({ ...e, slot: "" }));
          }}
          w={w}
          timeLabel={(d, h) => otherDay(d, h) + timeLabel(d, h)}
        />
        {/* the time picked reads under the calendar, where the slot's message goes too */}
        <p className="cf-note">{w.note.replace("{zone}", local ? zoneName() : "Central Time")}</p>
        <p className="cf-sum" aria-live="polite">
          {when}
        </p>
        {errors.slot ? (
          <p className="cf-msg" id="call-slot-msg" role="alert">
            {errors.slot}
          </p>
        ) : null}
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
