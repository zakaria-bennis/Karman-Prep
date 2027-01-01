"use client";

// The application to teach (/teach; founder, 2026-12-24), in three short steps by the form rules
// (docs/forms/form-rules.md): you, your teaching and your resume, then the video, which is required. A field
// is checked when you leave it, the button never blocks, answers survive a refresh, and the server checks
// everything again (teach/actions.ts). Built like the Schools page's call form. Styles: teach.css.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { sendApplication, startApplication } from "@/app/(site)/teach/actions";
import {
  APPLY_RULES,
  APPLY_STEPS,
  EXPERIENCE_MAX,
  OCCUPATIONS,
  SUBJECTS,
  type ApplyField,
} from "@/lib/apply/rules";
import type { Own } from "@/lib/apply/store";
import { CONTACT } from "@/lib/marketing/offer";
import { ERROR_RETRY, FORM_NETWORK, FORM_SENDING, formServer } from "@/lib/marketing/site-words";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { PHONE_INPUT, tidyPhone } from "@/lib/marketing/typed-phone";
import { busy } from "../live/kit";
import { Arrow, Icon } from "../parts";
import { failure, sendFile } from "./send-file";
import VideoStep from "./VideoStep";

const ID = "apply";
const KEEP = "karman-apply";
const TITLES = ["About you", "Your teaching", "Your video"];
const NEXT = ["Next: your teaching", "Next: your video", "Send my application"];

interface Kept {
  own?: Own;
  answers?: Record<string, string>;
  resume?: string;
  /** null when it is in but its length isn't known. */
  video?: number | null;
}
const kept = (): Kept => {
  try {
    return JSON.parse(sessionStorage.getItem(KEEP) ?? "{}") as Kept;
  } catch {
    return {};
  }
};
const keep = (more: Kept) => {
  try {
    sessionStorage.setItem(KEEP, JSON.stringify({ ...kept(), ...more }));
  } catch {
    /* private window: the answers simply aren't kept */
  }
};

export default function ApplyForm({
  heading,
  prompts,
  done: after,
}: {
  heading: string;
  /** What to do in the video, in order. */
  prompts: string[];
  /** What happens after it is sent. */
  done: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  const [own, setOwn] = useState<Own | null>(null);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [banner, setBanner] = useState("");
  const [resume, setResume] = useState("");
  const [part, setPart] = useState<number | null>(null);
  const [video, setVideo] = useState<number | null | undefined>(undefined);
  const [done, setDone] = useState<{ name: string; email: string; reference: string } | null>(null);
  const sending = useRef(false);
  const want = useRef<string | null>(null);

  const answers = () =>
    ref.current
      ? Object.fromEntries([...new FormData(ref.current)].map(([k, v]) => [k, String(v)]))
      : {};
  const value = (k: string) => answers()[k] ?? "";
  const check = (k: ApplyField, v: string) => setErrors((e) => ({ ...e, [k]: APPLY_RULES[k](v) }));
  const focus = (k: string) => document.getElementById(`${ID}-${k}`)?.focus();

  // what they had typed before a refresh, put back
  useEffect(() => {
    const was = kept();
    if (was.own) setOwn(was.own);
    if (was.resume) setResume(was.resume);
    if (was.video !== undefined) setVideo(was.video);
    for (const el of ref.current?.elements ?? []) {
      const field = el as HTMLInputElement;
      const v = was.answers?.[field.name];
      if (!v || field.name === "website") continue;
      if (field.type === "radio" || field.type === "checkbox") field.checked = field.value === v;
      else field.value = v;
    }
  }, []);

  function checkStep(n: number): string {
    const found: Partial<Record<string, string>> = Object.fromEntries(
      (APPLY_STEPS[n] ?? []).map((k) => [k, APPLY_RULES[k](value(k))])
    );
    if (n === 1 && !resume) found.resume = "Add your resume as a PDF.";
    if (n === 2 && video === undefined)
      found.video = "Add your video. It's the part we look at most.";
    setErrors((e) => ({ ...e, ...found }));
    return Object.keys(found).find((k) => found[k]) ?? "";
  }

  function go(n: number, k = "") {
    want.current = k || APPLY_STEPS[n]?.[0] || "video";
    setBanner("");
    setStep(n);
  }
  useEffect(() => {
    if (!want.current) return;
    focus(want.current);
    // a new step starts at its top: on a phone the last one's button was far below it
    const top = card.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) card.current?.scrollIntoView({ block: "start" });
    want.current = null;
  }, [step]);

  /** Which step a field sits in. */
  const home = (k: string) =>
    k === "video" ? 2 : k === "resume" || APPLY_STEPS[1].includes(k as ApplyField) ? 1 : 0;

  function wrong(
    r: { fields: Partial<Record<string, string>> } | { error: "server" | "many" | "gone" }
  ) {
    if ("error" in r) return setBanner(failure(r.error));
    setErrors((e) => ({ ...e, ...r.fields }));
    // the server found no file where this page thought there was one
    if (r.fields.resume) setResume("");
    if (r.fields.video) setVideo(undefined);
    const first = Object.keys(r.fields)[0] ?? "";
    if (home(first) === step) focus(first);
    else go(home(first), first);
  }

  async function press(work: () => Promise<void>) {
    const button = ref.current?.querySelector<HTMLButtonElement>('button[type="submit"]');
    sending.current = true;
    if (button) busy(button, true, FORM_SENDING);
    try {
      await work();
    } catch {
      setBanner(navigator.onLine ? formServer(CONTACT.general) : FORM_NETWORK);
    } finally {
      if (button) busy(button, false);
      sending.current = false;
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (sending.current) return;
    const bad = checkStep(step);
    if (bad) return focus(bad);
    setBanner("");
    if (step === 0)
      return press(async () => {
        const r = await startApplication(answers(), own);
        if (!r.ok) return wrong(r);
        // a new application has none of the old one's files
        if (own && r.own.id !== own.id) {
          setResume("");
          setVideo(undefined);
          keep({ resume: "", video: undefined });
        }
        setOwn(r.own);
        keep({ own: r.own });
        go(1);
      });
    if (!own) return go(0);
    if (step === 1) return go(2);
    await press(async () => {
      const a = answers();
      const r = await sendApplication(own, a, video ?? null);
      if (!r.ok) return wrong(r);
      sessionStorage.removeItem(KEEP);
      setDone({ name: (a.name ?? "").split(" ")[0], email: a.email ?? "", reference: r.reference });
    });
  }

  async function addResume(file: File | undefined) {
    if (!file || !own) return;
    setErrors((e) => ({ ...e, resume: "" }));
    setPart(0);
    const problem = await sendFile(own, "resume", file, setPart);
    setPart(null);
    if (problem) return setErrors((e) => ({ ...e, resume: problem }));
    setResume(file.name);
    keep({ resume: file.name });
  }

  useEffect(() => {
    if (done) card.current?.querySelector<HTMLElement>(".k-done")?.focus();
  }, [done]);

  const msg = (k: string) =>
    errors[k] ? (
      <p className="k-fieldmsg" id={`${ID}-${k}-msg`} role="alert">
        <Icon name="alert" />
        <span>{errors[k]}</span>
      </p>
    ) : null;
  const base = (k: ApplyField | "resume") => ({
    id: `${ID}-${k}`,
    name: k,
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `${ID}-${k}-msg` : undefined,
  });
  const typed = (k: ApplyField) => ({
    ...base(k),
    onBlur: (e: { target: { value: string } }) => e.target.value && check(k, e.target.value),
    onChange: (e: { target: { value: string } }) => errors[k] && check(k, e.target.value),
  });
  const field = (k: ApplyField, label: ReactNode, control: ReactNode, help = "") => (
    <div className="k-field">
      <label htmlFor={`${ID}-${k}`}>{label}</label>
      {control}
      {help ? <p className="help">{help}</p> : null}
      {msg(k)}
    </div>
  );
  const optional = (label: string) => (
    <>
      {label} <span className="au-opt">(optional)</span>
    </>
  );

  if (done)
    return (
      <div className="au-form au-call te-form" id={ID} ref={card}>
        <div className="k-done" tabIndex={-1}>
          <span className="k-badge">
            <Icon name="check" className="draw" />
          </span>
          <h3>Thanks{done.name ? `, ${done.name}` : ""}, your application is in</h3>
          <p>{after}</p>
          <p>
            Your reference is <b>{done.reference}</b>. A confirmation is on its way to {done.email}.
          </p>
        </div>
      </div>
    );

  return (
    <div className="au-form au-call te-form" id={ID} ref={card}>
      <h2 className="i-formh">{heading}</h2>
      <span className="au-bar te-bar" aria-hidden="true">
        {TITLES.map((t, i) => (
          <i key={t} data-on={i <= step ? "" : undefined} />
        ))}
      </span>
      <form
        {...NEEDS_CODE}
        className="k-form"
        noValidate
        ref={ref}
        onSubmit={onSubmit}
        onChange={() => keep({ answers: answers() })}
      >
        <fieldset className="au-step" hidden={step !== 0}>
          <legend className="au-progress">
            Step 1 of 3: <span>{TITLES[0]}</span>
          </legend>
          {field(
            "name",
            "Full name",
            <input
              {...typed("name")}
              type="text"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={80}
            />
          )}
          {field(
            "email",
            "Email",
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
          {field(
            "phone",
            optional("Phone"),
            <input
              {...typed("phone")}
              {...PHONE_INPUT}
              onChange={(e) => {
                tidyPhone(e.target, e.nativeEvent);
                typed("phone").onChange(e);
              }}
            />,
            "Only to set up a call if we move forward."
          )}
          <div className="k-field">
            <label className="te-adult">
              <input
                {...base("adult")}
                type="checkbox"
                value="yes"
                onChange={(e) => check("adult", e.target.checked ? "yes" : "")}
              />
              <span>I am 18 or older</span>
            </label>
            {msg("adult")}
          </div>
        </fieldset>

        <fieldset className="au-step" hidden={step !== 1}>
          <legend className="au-progress">
            Step 2 of 3: <span>{TITLES[1]}</span>
          </legend>
          {field(
            "occupation",
            "What do you do now?",
            <select
              {...base("occupation")}
              defaultValue=""
              onChange={(e) => check("occupation", e.target.value)}
            >
              <option value="" disabled>
                Choose one
              </option>
              {OCCUPATIONS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          )}
          <fieldset className="k-field">
            <legend>What would you like to teach?</legend>
            <div className="k-chips">
              {SUBJECTS.map((s, i) => (
                <label key={s}>
                  <input
                    type="radio"
                    name="subjects"
                    value={s}
                    id={i === 0 ? `${ID}-subjects` : undefined}
                    aria-describedby={errors.subjects ? `${ID}-subjects-msg` : undefined}
                    onChange={(e) => check("subjects", e.target.value)}
                  />
                  <span>{s}</span>
                </label>
              ))}
            </div>
            {msg("subjects")}
          </fieldset>
          {field(
            "score",
            optional("Your best SAT score"),
            <input {...typed("score")} type="text" inputMode="numeric" maxLength={4} />
          )}
          {field(
            "experience",
            "Who have you taught, and what?",
            <textarea {...typed("experience")} rows={5} maxLength={EXPERIENCE_MAX} />,
            "Tutoring, a classroom, a lab, a study group. Two or three sentences is fine."
          )}
          <div className="k-field">
            <span className="te-label" id={`${ID}-resume-l`}>
              Your resume
            </span>
            <button
              type="button"
              className="te-file"
              id={`${ID}-resume`}
              aria-describedby={`${ID}-resume-l${errors.resume ? ` ${ID}-resume-msg` : ""}`}
              aria-busy={part !== null || undefined}
              onClick={() => part === null && picker.current?.click()}
            >
              {part !== null
                ? `Sending, ${Math.floor(part * 100)}%`
                : resume
                  ? `${resume} (replace)`
                  : "Choose a PDF"}
            </button>
            <input
              ref={picker}
              type="file"
              accept="application/pdf"
              hidden
              onChange={(e) => {
                void addResume(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {msg("resume")}
          </div>
        </fieldset>

        <fieldset className="au-step" hidden={step !== 2}>
          <legend className="au-progress">
            Step 3 of 3: <span>{TITLES[2]}</span>
          </legend>
          <ol className="te-prompts">
            {prompts.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          {/* drawn only here, so the camera is off on every other step */}
          {step === 2 && own ? (
            <VideoStep
              own={own}
              sent={video}
              error={errors.video ?? ""}
              onTouch={() => setErrors((e) => ({ ...e, video: "" }))}
              onSent={(s) => {
                setVideo(s);
                keep({ video: s });
                setErrors((e) => ({ ...e, video: "" }));
              }}
            />
          ) : null}
        </fieldset>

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
            <span className="lb">{NEXT[step]}</span>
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
              onClick={() => go(step - 1)}
            >
              Back
            </button>
          ) : null}
        </div>
        <p className="help">
          We use this only to decide on your application. <a href="/privacy">Privacy Policy</a>
        </p>
      </form>
    </div>
  );
}
