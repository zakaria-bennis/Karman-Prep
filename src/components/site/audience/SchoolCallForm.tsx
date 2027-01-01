"use client";

// The Schools page's "book a call" card (founder, 2026-11-12), in place of the old school-license email.
// Two short steps, the easy answers first: 1, the school (its name, your role, how many students, when);
// 2, how to reach you. The progress bar says where you are. The school's name completes itself from the
// federal lists (SchoolField.tsx). Checks follow LeadFormCard: a field is checked when you leave it (empty fields aren't scolded on
// the way past) and clears the moment it's fixed; the button never blocks, a second press waits for the
// first; every send says what happened. The server (school-call-actions.ts) checks it all again and sends
// nothing: someone at Karman reads the request and writes back within three business days.
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { submitSchoolCall } from "@/app/(site)/schools/school-call-actions";
import {
  CALL_RULES,
  CALL_STEPS,
  CALL_TIMES,
  SCHOOL_ROLES,
  SCHOOL_SIZES,
  SCHOOL_STARTS,
  type CallField,
} from "@/lib/marketing/school-call";
import { CONTACT } from "@/lib/marketing/offer";
import {
  ERROR_RETRY,
  FORM_NETWORK,
  FORM_SENDING,
  formMany,
  formServer,
} from "@/lib/marketing/site-words";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { PHONE_INPUT, tidyPhone } from "@/lib/marketing/typed-phone";
import { keptForm } from "../live/kept";
import { busy } from "../live/kit";
import { Arrow, Icon } from "../parts";
import SchoolField from "./SchoolField";

const STEP_TITLES = ["About your school", "How to reach you"];
const ID = "call";
const typedHere = keptForm<Record<CallField, string>>("karman-school-call");

/** Brings the top of this part of the card out from under the site's bar, or up from below the screen. How far
 *  the bar and its fade reach is its scroll margin (school-call.css). Already in view, nothing moves. It moves at
 *  once: the site scrolls smoothly, and a place measured while the page still moves is the wrong one. */
const inView = (el: Element | null | undefined) => {
  if (!el) return;
  const { top } = el.getBoundingClientRect();
  const bar = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  if (top < bar || top > innerHeight - 80)
    el.scrollIntoView?.({ block: "start", behavior: "instant" });
};

export default function SchoolCallForm({ heading }: { heading: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [banner, setBanner] = useState("");
  const [done, setDone] = useState<{ name: string; email: string } | null>(null);
  const sending = useRef(false);
  /** The school's name typed before a reload; the other fields are filled below. */
  const [school, setSchool] = useState("");
  useEffect(() => {
    const was = typedHere.read();
    if (was.school) setSchool(was.school);
    for (const k of CALL_STEPS.flat()) {
      const el = ref.current?.elements.namedItem(k);
      if (k !== "school" && was[k] && el && "value" in el) el.value = was[k];
    }
  }, []);
  const keepTyped = () => {
    if (!ref.current) return;
    const now = new FormData(ref.current);
    typedHere.keep(Object.fromEntries(CALL_STEPS.flat().map((k) => [k, String(now.get(k) ?? "")])));
  };
  /** The field to focus once a step change has painted. */
  const want = useRef<string | null>(null);

  const value = (k: string) => (ref.current ? String(new FormData(ref.current).get(k) ?? "") : "");
  const check = (k: CallField, v: string) => setErrors((e) => ({ ...e, [k]: CALL_RULES[k](v) }));
  /** The cursor in a field, with the field's name in view above it. */
  const focus = (k: string) => {
    const el = document.getElementById(`${ID}-${k}`);
    el?.focus({ preventScroll: true });
    inView(el?.closest(".k-field"));
  };

  /** Checks one step's fields; focuses the first that needs fixing. True when all are fine. */
  function checkStep(n: number): boolean {
    const found = Object.fromEntries(CALL_STEPS[n].map((k) => [k, CALL_RULES[k](value(k))]));
    setErrors((e) => ({ ...e, ...found }));
    const first = CALL_STEPS[n].find((k) => found[k]);
    if (first) focus(first);
    return !first;
  }

  /** Shows step n and focuses `k` there (its first field by default). */
  function go(n: number, k: string = CALL_STEPS[n][0]) {
    want.current = k;
    setBanner("");
    setStep(n);
  }

  // a step change moves focus once it has painted (never on the first paint: the page shouldn't jump)
  useEffect(() => {
    if (!want.current) return;
    focus(want.current);
    // the step's own first line ("Step 2 of 2") shows too
    if (want.current === CALL_STEPS[step][0])
      inView(card.current?.querySelector(".au-step:not([hidden])"));
    want.current = null;
  }, [step]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (sending.current || !ref.current) return;
    if (step === 0) {
      if (checkStep(0)) go(1);
      return;
    }
    if (!checkStep(1)) return;
    const early = CALL_STEPS[0].find((k) => CALL_RULES[k](value(k)));
    if (early) return go(0, early);
    setBanner("");
    const data = Object.fromEntries(
      [...new FormData(ref.current).entries()].map(([k, v]) => [k, String(v)])
    );
    const button = ref.current.querySelector<HTMLButtonElement>('button[type="submit"]');
    sending.current = true;
    if (button) busy(button, true, FORM_SENDING);
    let result: Awaited<ReturnType<typeof submitSchoolCall>> | null = null;
    try {
      result = await submitSchoolCall(data);
    } catch {
      result = null; // the request failed: offline means the connection dropped, otherwise it was us
    }
    if (button) busy(button, false);
    sending.current = false;
    if (!result) return setBanner(navigator.onLine ? formServer(CONTACT.general) : FORM_NETWORK);
    if (!result.ok) {
      if ("fields" in result) {
        setErrors(result.fields);
        const bad = Object.keys(result.fields)[0] ?? "";
        const back = CALL_STEPS.findIndex((s) => (s as readonly string[]).includes(bad));
        if (back >= 0 && back !== step) go(back, bad);
        else focus(bad);
        return;
      }
      return setBanner((result.error === "many" ? formMany : formServer)(CONTACT.general));
    }
    typedHere.forget();
    // "Dr. Rot" is thanked as Dr. Rot, not as "Dr."
    const words = (data.name ?? "").trim().split(/\s+/);
    const titled = /^(dr|mr|mrs|ms|miss|prof|professor|principal|coach|rev|sr|fr)\.?$/i.test(
      words[0]
    );
    setDone({ name: (titled ? words.join(" ") : words[0]) ?? "", email: data.email ?? "" });
  }

  const doneTitle = done?.name
    ? `Thanks, ${done.name}, your call is requested`
    : "Your call is requested";
  const doneText = done
    ? `We'll write to ${done.email} within three business days to find a time that suits you. There is nothing else to fill in.`
    : "";

  // once sent: the confirmation takes focus, and the card, much shorter now, comes back into view
  useEffect(() => {
    if (!done) return;
    card.current?.querySelector<HTMLElement>(".k-done")?.focus({ preventScroll: true });
    inView(card.current);
  }, [done]);

  const describedBy = (k: string) => (errors[k] ? `${ID}-${k}-msg` : undefined);
  const msg = (k: string) =>
    errors[k] ? (
      <p className="k-fieldmsg" id={`${ID}-${k}-msg`} role="alert">
        <Icon name="alert" />
        <span>{errors[k]}</span>
      </p>
    ) : null;
  const field = (k: CallField, label: ReactNode, control: ReactNode) => (
    <div className="k-field">
      <label htmlFor={`${ID}-${k}`}>{label}</label>
      {control}
      {msg(k)}
    </div>
  );
  /** What every input and select carries: its name, and its message when it has one. */
  const base = (k: CallField) => ({
    id: `${ID}-${k}`,
    name: k,
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": describedBy(k),
  });
  /** A typed answer is checked when you leave it, and cleared as soon as it's fixed. */
  const typed = (k: CallField) => ({
    ...base(k),
    onBlur: (e: { target: { value: string } }) => e.target.value && check(k, e.target.value),
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      if (k === "phone") tidyPhone(e.target, e.nativeEvent);
      if (errors[k]) check(k, e.target.value);
    },
  });
  const choose = (k: CallField, options: readonly string[], placeholder = "Choose one") => (
    <select {...base(k)} defaultValue="" onChange={(e) => check(k, e.target.value)}>
      <option value="" disabled={placeholder === "Choose one"}>
        {placeholder}
      </option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  const optional = (label: string) => (
    <>
      {label} <span className="au-opt">(optional)</span>
    </>
  );

  return (
    <div className="au-form au-call" id={ID} ref={card}>
      {done ? (
        <div className="k-done" tabIndex={-1}>
          <span className="k-badge">
            <Icon name="check" className="draw" />
          </span>
          <h3>{doneTitle}</h3>
          <p>{doneText}</p>
        </div>
      ) : (
        <>
          <h3 className="i-formh">{heading}</h3>
          <span className="au-bar" aria-hidden="true">
            <i data-on="" />
            <i data-on={step > 0 ? "" : undefined} />
          </span>
          <form
            {...NEEDS_CODE}
            className="k-form"
            id={`${ID}f`}
            noValidate
            ref={ref}
            onSubmit={onSubmit}
            onChange={keepTyped}
          >
            {[0, 1].map((n) => (
              <fieldset key={n} className="au-step" hidden={step !== n}>
                <legend className="au-progress">
                  Step {n + 1} of 2: <span>{STEP_TITLES[n]}</span>
                </legend>
                {n === 0 ? (
                  <>
                    {field(
                      "school",
                      "School name",
                      <SchoolField
                        {...base("school")}
                        key={school}
                        start={school}
                        maxLength={120}
                        onSettled={(v, left) => {
                          typedHere.keep({ school: v });
                          if (left ? v : errors.school) check("school", v);
                        }}
                      />
                    )}
                    <div className="k-pair">
                      {field("role", "Your role", choose("role", SCHOOL_ROLES))}
                      {field("students", "Number of students", choose("students", SCHOOL_SIZES))}
                    </div>
                    <fieldset className="k-field">
                      <legend>When would you like to start?</legend>
                      <div className="k-chips">
                        {SCHOOL_STARTS.map((s, i) => (
                          <label key={s}>
                            <input
                              type="radio"
                              name="start"
                              value={s}
                              id={i === 0 ? `${ID}-start` : undefined}
                              aria-describedby={describedBy("start")}
                              onChange={(e) => check("start", e.target.value)}
                            />
                            <span>{s}</span>
                          </label>
                        ))}
                      </div>
                      {msg("start")}
                    </fieldset>
                  </>
                ) : (
                  <>
                    {field(
                      "name",
                      "Your name",
                      <input
                        {...typed("name")}
                        type="text"
                        autoComplete="name"
                        autoCapitalize="words"
                        maxLength={60}
                      />
                    )}
                    {field(
                      "email",
                      "Work email",
                      <input
                        {...typed("email")}
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        autoCapitalize="off"
                        spellCheck={false}
                        maxLength={254}
                      />
                    )}
                    <div className="k-pair">
                      {field(
                        "phone",
                        optional("Phone"),
                        <input {...typed("phone")} {...PHONE_INPUT} />
                      )}
                      {field(
                        "callTime",
                        optional("Best time for a call"),
                        choose("callTime", CALL_TIMES, "Any time")
                      )}
                    </div>
                  </>
                )}
              </fieldset>
            ))}
            {/* a field people never see or reach: bots fill it, the server drops what they send */}
            <input
              className="k-trap"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              defaultValue=""
            />
            <div className="k-slot">
              {banner ? (
                <div className="k-banner" role="alert">
                  <Icon name="alert" />
                  <span>{banner}</span>
                  <button type="button" onClick={() => ref.current?.requestSubmit()}>
                    {ERROR_RETRY}
                  </button>
                </div>
              ) : null}
            </div>
            <div className="au-go">
              <button className="btn" type="submit">
                <span className="lb">{step === 0 ? "Next" : "Book the call"}</span>
                <span className="go">
                  <Arrow />
                </span>
              </button>
              {step > 0 ? (
                <button
                  type="button"
                  className="au-back"
                  // held, or leaving a half-typed field shows its message and moves this from under the finger
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(0)}
                >
                  Back
                </button>
              ) : null}
            </div>
            {step > 0 ? (
              <p className="help">We use this only to set up the call. No mailing list.</p>
            ) : null}
          </form>
        </>
      )}
    </div>
  );
}
