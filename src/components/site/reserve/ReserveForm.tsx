"use client";

// Reserve a seat, built to docs/forms/form-rules.md (founder, 2026-11-13). The visitor is signed in
// before this form opens (founder, 2026-11-25: nobody pays before they have an account), so it asks only
// what the account does not already say. At most six short steps:
//   1. who is reserving (one tap, and it words the rest): not asked of a parent account, or of anyone
//      who already said;
//   2. the parent's email, asked only of a student (a parent's is their account's);
//   3. the student's first name, alone (the seat is theirs): not asked of a student whose account has it;
//   4. the parent's name and mobile phone, after a word back about the student;
//   5. the SAT date the cohort ends on (one tap, no Continue): not asked when it is already known;
//   6. how to pay (one tap, no Continue), with the total and the guarantee on screen, then our payment page.
// The reservation is saved from the first answer, so a family who stops can be followed up, and coming
// back (or pressing Back on the payment page) carries on where they were.
// Nothing else is asked before payment: a buyer who has decided should reach the payment page fast, and the
// questions that get the student started come right after it (RegistrationFlight.tsx).
// The price is in view from the first step. Each field keeps its name while it is typed in, is checked when
// it is left, and says how to fix what is wrong. Buttons are never greyed out: a press shows every gap and
// puts the cursor in the first. Answers survive Back, a refresh and a return from the payment page.
// Steps are measured with form_step events (never what was typed). Words: reserve-copy.ts. Styles: reserve.css.
import { ParentPicture, StudentPicture } from "./RolePictures";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { payForSeat, saveEmail, saveNames } from "@/app/(site)/reserve/actions";
import { track } from "@/lib/analytics/client";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { formatPhone, savedName } from "@/lib/marketing/lead-rules";
import { RESERVE as W } from "@/lib/marketing/reserve-copy";
import { keepKnown, readKnown, type Known } from "@/lib/onboarding/known";
import { UNDECIDED, type OpenProgram } from "@/lib/reserve/programs";
import { ROUTES } from "../routes";
import { keptForm } from "../live/kept";
import { INPUT, OK, WRONG, fullName, knownName, problem, tidied, type Field } from "./fields";

type Who = "parent" | "student";
type Pay = "full" | "installments";
const STEPS = ["who", "email", "student", "parent", "date", "pay"] as const;
const at = (step: (typeof STEPS)[number]) => STEPS.indexOf(step);

/** What the signed-in account already says (lib/reserve/buyer.ts). */
export interface ReserveMe {
  who: Who | null;
  firstName: string;
  fullName: string;
  /** The SAT the account is taking, YYYY-MM-DD, or "". */
  satDate: string;
  /** Whose answers are kept in this browser: another account on the same computer never sees them. */
  account?: string;
}
/** What is typed and not saved yet, in this tab, and the class picked, on this device. */
const typedBy = (me: ReserveMe) =>
  keptForm<Record<Field, string>>(`karman-reserve:${me.account ?? ""}`);
const classOf = (me: ReserveMe) =>
  keptForm<{ program: string }>(`karman-class:${me.account ?? ""}`, "device");
/** The account's unfinished reservation, carried on with. */
export interface ReserveOpen {
  id: string;
  who: Who;
  email: string;
  name: string;
  student: string;
  phone: string;
  program: string;
  /** The student named on it has Private hours to use first: the line saying so. The form opens on whose
   *  seat it is, so another student can be named, and never on how to pay. */
  wait?: string | null;
}

/** Where the form opens: on the first question that is not answered yet, by the account, its unfinished
 *  reservation, or what this browser was told before (`known`). */
function opening(
  programs: OpenProgram[],
  me: ReserveMe,
  open: ReserveOpen | null,
  known: Known,
  picked?: string,
  /** The class picked here on an earlier visit, newer than the one the reservation has. */
  before?: string
) {
  const role = open?.who ?? me.who ?? known.role ?? null;
  const sat = me.satDate || known.satDate || "";
  // the very SAT, year and day: a date saved for March 2026 is not the March 2027 cohort, and a
  // passed date matches no open cohort, so it pre-places nothing
  const theirs = sat ? programs.find((p) => p.satDate === sat.slice(0, 10)) : undefined;
  const offered = (id?: string) =>
    id && (id === UNDECIDED || programs.some((p) => p.id === id)) ? id : undefined;
  const program = picked ?? offered(before) ?? offered(open?.program) ?? theirs?.id ?? "";
  // the account's own name is the student's for a student, the parent's for a parent
  const student = open?.student || (role === "student" ? knownName(me) : "");
  const skip = {
    // what only this browser was told can be a slip, or somebody else's: Back leads to it
    who: Boolean(open?.who ?? me.who),
    student: role === "student" && Boolean(knownName(me)),
    date: Boolean(program),
  };
  const answered: Record<(typeof STEPS)[number], boolean> = {
    who: Boolean(role),
    email: role === "parent" || Boolean(open?.email),
    student: Boolean(student) && !open?.wait,
    parent: Boolean(open?.name && open?.phone),
    date: skip.date,
    pay: false,
  };
  const step = STEPS.findIndex((x) => !answered[x]);
  return { role, program, student, name: role === "parent" ? fullName(me) : "", skip, step };
}

export default function ReserveForm({
  programs,
  me,
  open,
  picked: fromPricing,
  note,
}: {
  programs: OpenProgram[];
  /** The cohort picked on the Pricing card. */
  picked?: string;
  /** Said over the form: a seat whose bank payment is still on its way. */
  note?: string | null;
  me: ReserveMe;
  open: ReserveOpen | null;
}) {
  // the server already draws the step the form opens on, so nothing on the page moves once it is up
  const [first] = useState(() => opening(programs, me, open, {}, fromPricing));
  const [step, setStep] = useState(first.step);
  const [dir, setDir] = useState<1 | -1>(1);
  const [who, setWho] = useState<Who | null>(first.role);
  const [v, setV] = useState<Record<Field, string>>({
    email: open?.email ?? "",
    name: open?.name || first.name,
    student: first.student,
    phone: open?.phone ? formatPhone(open.phone) : "",
  });
  const [bad, setBad] = useState<Partial<Record<Field | "form", string>>>(
    open?.wait ? { form: open.wait } : {}
  );
  const [id, setId] = useState<string | null>(open?.id ?? null);
  const [program, setProgram] = useState(first.program);
  const [pay, setPay] = useState<Pay | null>(null);
  const [busy, start] = useTransition();
  const [ready, setReady] = useState(false);
  // steps that are already answered (by the account, or earlier in this browser): never asked twice
  const [skip, setSkip] = useState(first.skip);
  const trap = useRef<HTMLInputElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const since = useRef(0);
  const name = STEPS[step];
  const say = who ?? "parent";
  // a parent's own account already has their name
  const nameKnown = who === "parent" && Boolean(fullName(me));
  const stepRef = useRef(0);
  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  // what this browser was told before (who, which SAT) fills the gaps for a brand-new account
  useEffect(() => {
    const typed = typedBy(me).read();
    if (fromPricing) classOf(me).keep({ program: fromPricing });
    const now = opening(programs, me, open, readKnown(), fromPricing, classOf(me).read().program);
    // another child was typed and the page loaded again before it was saved: their step opens with that name, or the
    // seat would be paid for under the one before
    const other = typed.student && savedName(typed.student);
    const renamed = Boolean(open?.student && other && other !== open.student);
    setWho(now.role);
    setProgram(now.program);
    setV((old) => ({
      ...old,
      email: old.email || typed.email || "",
      student: (renamed && typed.student) || now.student || old.student || typed.student || "",
      name: old.name || now.name || typed.name || "",
      phone: old.phone || typed.phone || "",
    }));
    setSkip(now.skip);
    setStep(renamed ? Math.min(now.step, at("student")) : now.step);
    setReady(true);
  }, [programs, me, open, fromPricing]);

  // each step: note that it was seen, and put the cursor where the visitor will type
  useEffect(() => {
    if (!ready) return;
    since.current = Date.now();
    track("form_step", { form: "reserve", step: STEPS[step], kind: "view" });
    if (STEPS[step] !== "who") {
      const root = card.current;
      (
        root?.querySelector<HTMLElement>(".rs-pill input") ?? root?.querySelector<HTMLElement>("h1")
      )?.focus();
    }
  }, [ready, step]);
  // the choices are switched off while payment opens, which drops the focus: if it did not open, the
  // keyboard is put back on the step
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy && document.activeElement === document.body)
      card.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    wasBusy.current = busy;
  }, [busy]);
  // the reason sits under the choices, past the bottom of a phone's screen: brought up
  const why = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (bad.form) why.current?.scrollIntoView?.({ block: "nearest" });
  }, [bad.form]);
  // leaving with the form unfinished: which step it was
  useEffect(() => {
    const leave = () => {
      if (document.visibilityState === "hidden")
        track("form_step", { form: "reserve", step: STEPS[stepRef.current], kind: "leave" });
    };
    document.addEventListener("visibilitychange", leave);
    return () => document.removeEventListener("visibilitychange", leave);
  }, []);

  const go = (to: number) => {
    const forward = to > step;
    track("form_step", {
      form: "reserve",
      step: name,
      kind: forward ? "next" : "back",
      seconds: Math.min(3600, Math.round((Date.now() - since.current) / 1000)),
    });
    setDir(forward ? 1 : -1);
    setBad({});
    setStep(to);
  };

  /** Which SAT: the tap is the answer, so it shows for a moment and the form moves on (founder,
   *  2026-11-25: a question answered by a tap has no Continue). */
  const choosing = useRef(0);
  /** The arrow keys walk through the choices, so they only pick one; Space or Enter then goes on, as a
   *  tap does. Otherwise no one on a keyboard could get past the first choice. */
  const walking = useRef(false);
  const onKeys = (e: KeyboardEvent, goOn: () => void) => {
    walking.current = e.key.startsWith("Arrow");
    // a browser sends no click for Space on a choice that is picked already, and none for Enter
    const on = e.target;
    if ((e.key !== "Enter" && e.key !== " ") || !(on instanceof HTMLInputElement) || !on.checked)
      return;
    e.preventDefault();
    goOn();
  };
  const choose = (programId: string) => {
    setProgram(programId);
    classOf(me).keep({ program: programId });
    // the page's address names the class too: it held the one picked on Pricing, and a reload or a copied link went
    // back to that one
    const here = new URL(window.location.href);
    if (programId === UNDECIDED) here.searchParams.delete("sat");
    else here.searchParams.set("sat", programId);
    window.history.replaceState(window.history.state, "", here);
    window.clearTimeout(choosing.current);
    if (walking.current) return;
    choosing.current = window.setTimeout(() => go(at("pay")), 260);
  };
  /** How to pay: the same, and the payment page opens. */
  const choosePay = (how: Pay) => {
    if (busy || !id) return;
    setPay(how);
    window.clearTimeout(choosing.current);
    if (walking.current) return;
    choosing.current = window.setTimeout(
      () =>
        start(async () => {
          track("form_step", { form: "reserve", step: "pay", kind: "choice", value: how });
          const res = await reach(
            payForSeat({
              reservationId: id,
              programId: program || UNDECIDED,
              payment: how,
            })
          );
          if (res.ok) return window.location.assign(res.url);
          setPay(null);
          failed(res);
        }),
      220
    );
  };

  const set = (k: Field, value: string) => {
    setV((old) => ({ ...old, [k]: value }));
    typedBy(me).keep({ [k]: value });
    // a message goes the moment its field is put right; none appears while typing
    if (bad[k] && OK[k](value)) setBad((old) => ({ ...old, [k]: undefined }));
  };
  const leave = (k: Field) => {
    if (!v[k] || OK[k](v[k])) return;
    setBad((old) => ({ ...old, [k]: WRONG[k] }));
    track("form_step", { form: "reserve", step: name, kind: "error", field: k });
  };
  /** Every gap on this step at once, and the cursor in the first. True when there is none. */
  const check = (fields: Field[], required: Field[]) => {
    const found: Partial<Record<Field, string>> = {};
    for (const k of fields)
      if (!OK[k](v[k]) || (required.includes(k) && !v[k].trim())) found[k] = problem(k, v[k]);
    setBad(found);
    const first = fields.find((k) => found[k]);
    if (first) {
      track("form_step", { form: "reserve", step: name, kind: "error", field: first });
      document.getElementById(`rs-${first}`)?.focus();
    }
    return !first;
  };
  /** A save that never reached the server fails like one the server refused: the form keeps what was typed and says
   *  "didn't go through", where an uncaught error in the transition would put up the error screen. */
  const reach = <T,>(call: Promise<T>) =>
    call.catch(() => ({ ok: false as const, error: "server" as const }));
  const failed = ({ error, line }: { error: string; line?: string }) => {
    if (error === "signedOut") {
      // what was typed is kept in this tab, so they come back to it
      const back = window.location.pathname + window.location.search;
      return window.location.assign(`${ROUTES.signIn}?redirect_url=${encodeURIComponent(back)}`);
    }
    // the line says to choose "I'm the student": that question is asked again, also when a reload had passed it
    if (error === "role") {
      setSkip((old) => ({ ...old, who: false }));
      go(at("who"));
    }
    setBad({
      form:
        line ??
        (error === "closed" ? W.errors.closed : error === "role" ? W.errors.role : W.errors.server),
    });
  };
  /** The reservation, made the first time something is saved (a parent's needs no email typed). */
  const reservation = async (filledBy: Who): Promise<string | null> => {
    if (id && filledBy === "parent") return id;
    const res = await reach(
      saveEmail({
        filledBy,
        email: v.email,
        company: trap.current?.value ?? "",
      })
    );
    if (!res.ok) {
      failed(res);
      return null;
    }
    setId(res.id);
    return res.id;
  };

  const submit: Record<(typeof STEPS)[number], () => void> = {
    who: () => {},
    // only a student is asked: the parent's email, saved (again, if it was corrected) on Continue
    email: () => {
      if (!check(["email"], ["email"]) || !who) return;
      start(async () => {
        if (await reservation(who)) go(next("email"));
      });
    },
    // the seat is for the student, so their name comes first and alone; the parent's name and phone
    // are the next question (founder, 2026-11-25)
    student: () => {
      if (!check(["student"], ["student"]) || !who) return;
      // a parent's reservation starts here (their email is their account's), so a family who stops
      // after this step can still be followed up
      start(async () => {
        if (await reservation(who)) go(at("parent"));
      });
    },
    parent: () => {
      const asked: Field[] = nameKnown ? ["phone"] : ["name", "phone"];
      if (!check(asked, asked) || !who) return;
      start(async () => {
        const seat = await reservation(who);
        if (!seat) return;
        const res = await reach(
          saveNames({
            reservationId: seat,
            parentName: v.name,
            studentFirst: v.student,
            phone: v.phone,
          })
        );
        if (!res.ok && res.error === "name") {
          // back to the student's name, asked even when the account had filled it in
          setSkip((old) => ({ ...old, student: false }));
          go(at("student"));
          return setBad({ student: W.errors.realName[who] });
        }
        if (!res.ok) return failed(res);
        // saved with the reservation now; a second child's form must not open with this one's name
        typedBy(me).forget();
        go(next("parent"));
      });
    },
    date: () => {
      if (program) go(at("pay"));
    },
    pay: () => {
      if (pay) choosePay(pay);
    },
  };

  const field = (k: Field, label: string, opts: { optional?: boolean } = {}) => (
    <div className="rs-field" key={k}>
      <label
        className="rs-pill"
        data-bad={bad[k] ? true : undefined}
        data-filled={v[k] ? true : undefined}
      >
        <span>
          {label}
          {opts.optional ? <em> ({W.optional})</em> : null}
        </span>
        <input
          id={`rs-${k}`}
          name={k}
          value={v[k]}
          aria-invalid={bad[k] ? true : undefined}
          aria-describedby={bad[k] ? `rs-${k}-msg` : undefined}
          onChange={(e) => set(k, tidied(k, e.target, e.nativeEvent))}
          onCompositionEnd={(e) => set(k, tidied(k, e.currentTarget))}
          onBlur={() => leave(k)}
          {...INPUT[k]}
        />
      </label>
      {bad[k] ? (
        <p className="rs-msg" id={`rs-${k}-msg`} role="alert">
          {bad[k]}
        </p>
      ) : null}
    </div>
  );

  /** The cohort chosen; none while the SAT date is still undecided. */
  const picked = programs.find((p) => p.id === program);

  const steps: Record<(typeof STEPS)[number], ReactNode> = {
    who: (
      <>
        <h1 tabIndex={-1}>{W.who.headline}</h1>
        <div className="rs-pick">
          {(["parent", "student"] as const).map((k) => (
            <button
              type="button"
              key={k}
              data-on={who === k || undefined}
              onClick={() => {
                setWho(k);
                keepKnown({ role: k });
                track("form_step", { form: "reserve", step: "who", kind: "choice", value: k });
                // a parent's email is their account's; a student whose account has a name is not
                // asked for it
                const skipName = k === "student" && Boolean(knownName(me));
                setV((old) => ({
                  ...old,
                  // the account's own name, put in for the other answer, is not the other person's
                  student: skipName
                    ? knownName(me)
                    : old.student === knownName(me)
                      ? ""
                      : old.student,
                  name:
                    k === "parent"
                      ? old.name || fullName(me)
                      : old.name === fullName(me)
                        ? ""
                        : old.name,
                }));
                setSkip((old) => ({ ...old, student: skipName }));
                go(at(k === "parent" ? "student" : "email"));
              }}
            >
              {k === "parent" ? <ParentPicture /> : <StudentPicture />}
              {W.who[k]}
            </button>
          ))}
        </div>
      </>
    ),
    email: (
      <>
        <h1 tabIndex={-1}>{W.email[say].headline}</h1>
        {field("email", W.email[say].field)}
        <input
          ref={trap}
          className="rs-trap"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
      </>
    ),
    student: (
      <>
        <h1 tabIndex={-1}>{W.names[say].headline}</h1>
        {field("student", W.names[say].student)}
      </>
    ),
    parent: (
      <>
        {/* something back for the name they just gave, before the next ask */}
        <p className="rs-note rs-gave">{W.names[say].gave.replace("{name}", v.student.trim())}</p>
        {/* a parent whose account has their name is asked only for the phone */}
        <h1 tabIndex={-1}>{nameKnown ? W.names.phoneHeadline : W.names[say].parentHeadline}</h1>
        {nameKnown ? null : field("name", W.names[say].name)}
        {field("phone", W.names.phone)}
      </>
    ),
    date: (
      <>
        <h1 tabIndex={-1}>{W.score.headline}</h1>
        <fieldset
          className="rs-dates"
          data-n={programs.length}
          onKeyDown={(e) => onKeys(e, () => program && choose(program))}
          onKeyUp={() => (walking.current = false)}
        >
          <legend className="rs-trap">{W.score.headline}</legend>
          {programs.map((p) => (
            <label key={p.id} data-on={p.id === program || undefined}>
              <input
                type="radio"
                name="program"
                checked={p.id === program}
                onChange={() => choose(p.id)}
                onClick={() => choose(p.id)}
              />
              <b>{p.month}</b>
            </label>
          ))}
          <label className="rs-wide" data-on={program === UNDECIDED || undefined}>
            <input
              type="radio"
              name="program"
              checked={program === UNDECIDED}
              onChange={() => choose(UNDECIDED)}
              onClick={() => choose(UNDECIDED)}
            />
            <b>{W.score.notSure}</b>
          </label>
        </fieldset>
      </>
    ),
    pay: (
      <>
        {/* which cohort this is, with a way to change it: it may have been filled in for them */}
        {who === "parent" && v.student ? (
          <p className="rs-note rs-chosen">
            {W.pay.seatFor.replace("{name}", v.student.trim())}{" "}
            <button
              type="button"
              className="rs-change"
              disabled={busy}
              onClick={() => go(at("student"))}
            >
              {W.pay.change}
            </button>
          </p>
        ) : null}
        <p className="rs-note rs-chosen">
          {picked
            ? W.pay.chosen
                .replace("{sat}", picked.sat)
                .replace("{starts}", picked.starts.replace(/, \d{4}$/, ""))
            : W.pay.chosenOpen}{" "}
          <button
            type="button"
            className="rs-change"
            disabled={busy}
            onClick={() => {
              setSkip((old) => ({ ...old, date: false }));
              go(at("date"));
            }}
          >
            {W.pay.change}
          </button>
        </p>
        <h1 tabIndex={-1}>{W.pay.headline}</h1>
        <fieldset
          className="rs-pay"
          disabled={busy}
          onKeyDown={(e) => onKeys(e, () => pay && choosePay(pay))}
          onKeyUp={() => (walking.current = false)}
        >
          <legend className="rs-trap">{W.pay.headline}</legend>
          {(
            [
              ["full", W.pay.full, W.pay.fullPrice, W.pay.fullNote],
              ["installments", W.pay.parts, W.pay.partsPrice, W.pay.partsNote],
            ] as const
          ).map(([k, label, price, note]) => (
            <label key={k} data-on={pay === k || undefined}>
              <input
                type="radio"
                name="pay"
                checked={pay === k}
                onChange={() => choosePay(k)}
                onClick={() => choosePay(k)}
              />
              <span>{label}</span>
              <b className="num">{price}</b>
              <small>{note}</small>
            </label>
          ))}
        </fieldset>
        {busy ? (
          <p className="rs-note rs-opening" role="status">
            {W.pay.sending}
          </p>
        ) : (
          <p className="rs-note rs-promise">{W.pay.promise}</p>
        )}
      </>
    ),
  };

  // the questions actually asked, in order: where Back and Continue lead
  const asked = STEPS.filter(
    (x) =>
      !(x === "who" && skip.who) &&
      !(x === "email" && who === "parent") &&
      !(x === "student" && skip.student) &&
      !(x === "date" && skip.date)
  );
  // the count: the same steps for everyone reserving the same way, whatever is already answered, so it never
  // changes under the visitor. Who is reserving decides how many there are, so that question has no number.
  const counted = STEPS.filter(
    (x) => x !== "who" && !(x === "email" && who === "parent") && !(x === "student" && skip.student)
  );
  const nth = counted.indexOf(name) + 1;
  const next = (from: (typeof STEPS)[number]) => at(asked[asked.indexOf(from) + 1] ?? "pay");
  const before = asked[asked.indexOf(name) - 1];
  return (
    <div className="rs gq-card" ref={card}>
      <header className="rs-head">
        <p className="rs-sum">{W.summary}</p>
        <p className="rs-count" aria-live="polite">
          {nth
            ? W.stepOf.replace("{n}", String(nth)).replace("{total}", String(counted.length))
            : null}
        </p>
        <i
          className="rs-bar"
          style={{ "--p": `${(nth / counted.length) * 100}%` } as CSSProperties}
          aria-hidden="true"
        />
      </header>
      {note ? <p className="rs-note">{note}</p> : null}
      <form
        className="rs-step"
        key={name}
        {...NEEDS_CODE}
        data-dir={dir}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) submit[name]();
        }}
      >
        {steps[name]}
        {name === "who" ? null : (
          <div className="rs-nav">
            {/* Back goes to the last question that was asked; the first one has no Back */}
            {before ? (
              <button
                type="button"
                className="rs-back"
                // the second half of a double tap on the question before lands here
                onClick={() => Date.now() - since.current > 400 && go(at(before))}
                disabled={busy}
              >
                {W.back}
              </button>
            ) : (
              <span />
            )}
            {/* a question answered by one tap has no Continue */}
            {name === "date" || name === "pay" ? null : (
              <button
                type="submit"
                className="btn"
                aria-disabled={busy || undefined}
                data-busy={busy || undefined}
              >
                <span className="lb">{W.next}</span>
              </button>
            )}
          </div>
        )}
      </form>
      {bad.form ? (
        <p className="rs-msg rs-form-msg" role="alert" ref={why}>
          {bad.form}
        </p>
      ) : null}
    </div>
  );
}
