"use client";

// The conversation on the Contact page. The gray bubbles are Karman's and are automatic, which the first line
// says; nothing here acts as if someone were typing. The name and the email are typed in the visitor's own blue
// bubbles, which stay open to change, and the message in the field at the bottom. A message shows at once with
// what became of it under it: Sending, Sent, or Not sent with the reason and a way to try again. It is never
// lost, and the server (contact/actions.ts) sends one message once however often it is tried.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  sendContact,
  type ContactProblems,
  type ContactResult,
} from "@/app/(site)/contact/actions";
import { Fox } from "@/components/portal/Fox";
import { ROUTES } from "@/components/site/routes";
import { CONTACT_RULES, type ContactField } from "@/lib/marketing/contact-rules";
import { keptForm } from "@/components/site/live/kept";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { POSTED } from "./ContactRoom";
import { pairs, type CopySection } from "@/lib/marketing/site-copy-format";

/** How long a send may take before it counts as failed. */
const PATIENCE_MS = 20_000;

interface Message {
  id: string;
  name: string;
  email: string;
  message: string;
  state: "sending" | "sent" | "failed";
  why?: string;
}

/** Name, email and the message not sent yet, kept in this tab so a reload does not empty them. */
const typedHere = keptForm<Record<ContactField, string> & { unsent: Message[] }>("karman-contact");

/** Where the conversation stands on a drawn tablet (contact-wide.css). */
const DRAWN = "(min-width: 720px) and (min-height: 600px)";

/** In the order they are asked. */
const FIELDS = ["name", "email", "message"] as const;

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `m-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** The server's answer, or null when none came: the connection dropped, or it took too long. */
async function trySend(input: Record<string, string>): Promise<ContactResult | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      sendContact(input),
      new Promise<null>((done) => {
        timer = setTimeout(done, PATIENCE_MS, null);
      }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default function ContactChat({ words }: { words: CopySection }) {
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  /** The visitor's own clock, known only once the page is on their screen. */
  const [time, setTime] = useState("");
  useEffect(() => {
    setTime(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
  }, []);
  useEffect(() => {
    const was = typedHere.read();
    for (const k of ["name", "email"] as const) {
      const el = form.current?.elements.namedItem(k) as HTMLInputElement | null;
      if (el && was[k]) el.value = was[k];
    }
    if (was.message) setText(was.message);
    // what did not go is still here after a reload, with its "Try again"
    if (was.unsent?.length)
      setSent(
        was.unsent.map((m) => ({ ...m, state: "failed", why: m.why ?? words["error server"] }))
      );
  }, [words]);
  const [errors, setErrors] = useState<ContactProblems>({});
  const [sent, setSent] = useState<Message[]>([]);
  /** A message was just sent and is not on the screen yet: a second press in that moment is the same one. */
  const held = useRef(false);

  const value = (k: "name" | "email" | "company") =>
    String(new FormData(form.current!).get(k) ?? "");
  const show = (found: ContactProblems) => {
    setErrors(found);
    const first = FIELDS.find((k) => found[k]);
    if (!first) return;
    // in the middle of the screen: the message's own bar stands over the bottom of it and would hide the field
    const el = document.getElementById(`ct-${first}`);
    el?.focus({ preventScroll: true });
    // on the drawn tablet the conversation has its own place, and the page around it stays where it is
    const block = window.matchMedia?.(DRAWN).matches ? "nearest" : "center";
    if (first !== "message") el?.scrollIntoView?.({ block, behavior: "instant" });
  };

  // the field grows with the message, up to the height contact.css allows. The conversation keeps to its latest
  // line, on arrival too: on a low screen the form shows, and the rest is a scroll up
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
    // the conversation above gives way from the top, never from the name and email just typed
    const thread = log.current?.parentElement;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [text]);

  // what was just said comes into view
  useEffect(() => {
    held.current = false;
    if (sent.length) typedHere.keep({ unsent: sent.filter((m) => m.state !== "sent") });
    if (sent.length)
      log.current?.lastElementChild?.lastElementChild?.scrollIntoView?.({ block: "nearest" });
  }, [sent]);

  async function deliver(m: Message) {
    const put = (change: Partial<Message>) =>
      setSent((all) => all.map((x) => (x.id === m.id ? { ...x, ...change } : x)));
    put({ state: "sending", why: undefined });
    const { id, name, email, message } = m;
    const result = navigator.onLine
      ? await trySend({ id, name, email, message, company: value("company") })
      : null;
    if (result?.ok) {
      document.dispatchEvent(new Event(POSTED));
      return put({ state: "sent" });
    }
    if (result && "fields" in result) {
      // the server wants something changed: the words go back where they can be edited
      setSent((all) => all.filter((x) => x.id !== m.id));
      typedHere.keep({ unsent: typedHere.read().unsent?.filter((x) => x.id !== m.id) });
      setText((now) => now || message);
      return show(result.fields);
    }
    const why = result
      ? `error ${result.error}`
      : navigator.onLine
        ? "error server"
        : "error offline";
    put({ state: "failed", why: words[why] });
  }

  function send(e?: FormEvent) {
    e?.preventDefault();
    const now = { name: value("name").trim(), email: value("email").trim(), message: text.trim() };
    // one thing at a time, as in a conversation: the first that needs fixing
    const k = FIELDS.find((x) => CONTACT_RULES[x](now[x]));
    show(k ? { [k]: CONTACT_RULES[k](now[k]) } : {});
    if (k || held.current) return;
    held.current = true;
    const m: Message = { id: newId(), ...now, state: "sending" };
    setSent((all) => [...all, m]);
    setText("");
    typedHere.keep({ message: "" });
    void deliver(m);
  }

  /** With a keyboard, Enter sends and Shift with Enter starts a new line; on a touch screen Enter is a new line. */
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    e.preventDefault();
    send();
  };

  const recheck = (k: ContactField, v: string) =>
    setErrors((all) => (all[k] ? { ...all, [k]: CONTACT_RULES[k](v) } : all));
  const wrong = (k: ContactField) =>
    errors[k] ? (
      <small className="ct-wrong" id={`ct-${k}-msg`} role="alert">
        {words[errors[k]]}
      </small>
    ) : null;
  const marks = (k: ContactField) => ({
    id: `ct-${k}`,
    name: k,
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `ct-${k}-msg` : undefined,
  });
  const detail = (k: "name" | "email") => (
    <>
      <label className="ct-me ct-detail">
        <span>{words[`${k} label`]}</span>
        <input
          {...marks(k)}
          type={k === "email" ? "email" : "text"}
          autoComplete={k}
          autoCapitalize={k === "email" ? "none" : "words"}
          spellCheck={false}
          maxLength={k === "email" ? 254 : 60}
          placeholder={words[`${k} hint`]}
          onChange={(e) => {
            typedHere.keep({ [k]: e.target.value });
            recheck(k, e.target.value);
          }}
          onBlur={(e) => {
            const v = e.target.value;
            if (v.trim()) setErrors((all) => ({ ...all, [k]: CONTACT_RULES[k](v) }));
          }}
        />
      </label>
      {wrong(k)}
    </>
  );

  return (
    <form {...NEEDS_CODE} className="ct-form" ref={form} onSubmit={send} noValidate>
      {/* on a real phone this is the top of the screen, as in Messages: the way back, Karman, and the phone, which
          books the free call. The drawn phone shows only Karman (contact.css) */}
      <div className="ct-top">
        <a className="ct-round" href={ROUTES.home} aria-label={words.back}>
          <svg viewBox="0 0 12 20" aria-hidden="true">
            <path d="M10 2 2 10l8 8" />
          </svg>
        </a>
        <span className="ct-face" aria-hidden="true">
          <Fox size={50} />
        </span>
        <b aria-hidden="true">Karman</b>
        <a className="ct-round" href={ROUTES.call} aria-label={words["call title"]}>
          <svg viewBox="1.2 -0.65 24 24" aria-hidden="true">
            <path d="M7.2 3.6 9.7 3.2a1.4 1.4 0 0 1 1.5.9l1.1 2.9a1.4 1.4 0 0 1-.4 1.5L10.5 9.8a11.5 11.5 0 0 0 4.7 4.7l1.3-1.4a1.4 1.4 0 0 1 1.5-.4l2.9 1.1a1.4 1.4 0 0 1 .9 1.5l-.4 2.5a2.6 2.6 0 0 1-2.7 2.2C11.3 19.5 5.5 13.7 5 6.3a2.6 2.6 0 0 1 2.2-2.7z" />
          </svg>
        </a>
      </div>
      <div className="ct-thread">
        <small className="ct-today">
          <b>{words.today}</b> {time}
        </small>
        <small className="ct-note">{words.automatic}</small>
        <p className="ct-him">{words.hello}</p>
        <div className="ct-him ct-ways">
          <a className="ct-call" href={ROUTES.call}>
            {words["call title"]}
          </a>
          <ul>
            {pairs(words.write).map(([what, address]) => (
              <li key={address}>
                <a href={`mailto:${address}`}>
                  <span>{what}</span>
                  <b>{address}</b>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <p className="ct-him ct-tail">{words.ask}</p>
        {detail("name")}
        {detail("email")}
        <div className="k-trap" aria-hidden="true">
          <label>
            Company
            <input name="company" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <div className="ct-log" role="log" ref={log}>
          {sent.map((m) => (
            <div key={m.id} data-state={m.state} tabIndex={-1}>
              <p className="ct-me ct-tail">{m.message}</p>
              <small className="ct-state">
                {words[m.state === "failed" ? "not sent" : m.state]}
              </small>
              {m.state === "failed" ? (
                <>
                  <p className="ct-him ct-tail">{m.why}</p>
                  <button
                    type="button"
                    className="ct-again"
                    onClick={(e) => {
                      // the button goes as it is pressed: the place on the page stays with the message
                      e.currentTarget.parentElement?.focus({ preventScroll: true });
                      void deliver(m);
                    }}
                  >
                    {words.again}
                  </button>
                </>
              ) : null}
              {m.state === "sent" ? (
                <p className="ct-him ct-tail">
                  {words.thanks
                    .replace("{name}", () => m.name.split(" ")[0])
                    .replace("{email}", () => m.email)}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <div className="ct-bar">
        {wrong("message")}
        <div className="ct-box">
          <textarea
            {...marks("message")}
            ref={field}
            rows={1}
            aria-label={words["message label"]}
            placeholder={words["message label"]}
            value={text}
            onKeyDown={onKey}
            onChange={(e) => {
              setText(e.target.value);
              typedHere.keep({ message: e.target.value });
              recheck("message", e.target.value);
            }}
          />
          <button type="submit" aria-label={words.send} data-ready={text.trim() ? "" : undefined}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M10 16V4.5M4.8 9.5 10 4.3l5.2 5.2" />
            </svg>
          </button>
        </div>
      </div>
    </form>
  );
}
