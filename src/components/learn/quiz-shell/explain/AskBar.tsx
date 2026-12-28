"use client";
// One text bar at the foot of the explanation, "Ask about this question" (founder, 2026-12-22). Answers
// come in above it, in two or three sentences, written out word by word the first time they are seen.
//
// After a miss has been talked over, the same bar takes the idea back in the student's own words. Where
// talking is on, a microphone in the bar does for both: tap, speak, tap; the answer is written and said.
import { motion } from "framer-motion";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import MathText from "../../MathText";
import { raisePowers } from "@/lib/quiz/tidy-math";
import { useShellMotion } from "../motion";
import type { AskAbout, AskHow, AskTurn, Trouble } from "./ask-state";
import { canRecord, soundOf, useVoice } from "./use-voice";
import { VoiceLine } from "./VoiceLine";
import styles from "./ask.module.css";

/** The most a question may hold (question-ask/model.ts MAX_ASK). */
const MOST = 400;

function Answer({ text, fresh }: { text: string; fresh: boolean }) {
  const { reduced } = useShellMotion();
  if (!fresh || reduced || /[\\$]/.test(text)) return <MathText text={raisePowers(text)} />;
  return (
    <>
      {raisePowers(text)
        .split(/(?<=\s)/)
        .map((word, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, delay: i * 0.028, ease: "easeOut" }}
          >
            {word}
          </motion.span>
        ))}
    </>
  );
}

const TROUBLE: Record<Trouble, string> = {
  quiet: "Karman didn\u2019t catch that. Try again.",
  minutes: "That\u2019s all your talking time this month. You can still type.",
  away: "Karman can\u2019t answer right now. Try again later.",
  error: "That did not go through. Try again.",
};
const BLOCKED = "Karman can\u2019t hear you. Allow the microphone in your browser, then try again.";

/** Always under the bar, so nobody takes the tutor for a person. */
const AUTOMATED = "Answers here are automated, not from a person.";

const LABEL: Record<AskHow, string> = {
  ask: "Ask about this question",
  back: "Say it in your own words",
};

/** Under the latest answer. Pressed, a person checks it (src/lib/question-ask/looks-wrong.ts). */
function LooksWrong({ at, press }: { at: AskTurn["doubt"]; press: () => void }) {
  if (at === "no") return null;
  if (at === "sent")
    return (
      <p className={styles.sent} role="status">
        Thank you. A person will check this answer.
      </p>
    );
  return (
    <button
      type="button"
      className={styles.doubt}
      aria-busy={at === "sending" || undefined}
      onClick={press}
    >
      {at === "failed" ? "That did not go through. Try again." : "This looks wrong"}
    </button>
  );
}

/** What a person decided about an answer the student doubted. */
const VERDICT = {
  wrong: "You were right to question this answer. Karman got it wrong.",
  right: "You said this answer looked wrong. A person checked it, and it is right.",
} as const;

/** A round button in the bar. `quiet` ones carry no color of their own. */
function Round({
  label,
  quiet,
  reduced,
  children,
  ...rest
}: {
  label: string;
  quiet?: boolean;
  reduced: boolean;
  children: ReactNode;
  type?: "submit" | "button";
  busy?: boolean;
  onClick?: () => void;
}) {
  const { busy, type = "button", onClick } = rest;
  return (
    <motion.button
      type={type}
      aria-label={label}
      aria-busy={busy || undefined}
      disabled={busy}
      data-quiet={quiet || undefined}
      onClick={onClick}
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {children}
      </svg>
    </motion.button>
  );
}
const UP = <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />;

export function AskBar({
  about,
  missed = false,
  stuck,
}: {
  about: AskAbout;
  missed?: boolean;
  /** After a second miss on the same idea the tutor speaks first (founder, 2026-12-23) and offers the
   *  explanation's steps, by name where they have one. */
  stuck?: readonly (string | null)[];
}) {
  const [words, setWords] = useState("");
  const [how, setHow] = useState<AskHow>("ask");
  const { reduced } = useShellMotion();
  const id = useId();
  const end = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const spent = about.left === 0;

  // what is recorded goes when the student taps again, or when the turn is full
  const finish = useRef(() => {});
  const voice = useVoice(() => finish.current());
  /** The recording could not be used. */
  const [unheard, setUnheard] = useState(false);
  finish.current = () => {
    void voice.stop().then(async (sound) => {
      if (!sound) return setUnheard(true);
      const say = await about.talk(sound, how);
      // a reply nobody is there to hear is not made
      const reply = say && voice.here() && (await soundOf(say));
      if (reply) await voice.play(reply);
    });
  };
  // known only in the browser, so the page is the same from the server
  const [able, setAble] = useState(false);
  useEffect(() => setAble(canRecord()), []);
  const mic = able && about.voice;
  const listening = voice.at === "listening" || voice.at === "opening";

  // the button just pressed is gone, so the keyboard is given the next one: Send while listening, and the
  // bar itself afterwards (never the text field, which would open a phone's keyboard)
  const bar = useRef<HTMLFormElement>(null);
  const was = useRef(voice.at);
  useEffect(() => {
    const before = was.current;
    was.current = voice.at;
    if (voice.at === "opening") bar.current?.querySelector("button")?.focus();
    else if (voice.at === "listening")
      bar.current?.querySelector<HTMLButtonElement>("button[type=submit]")?.focus();
    else if (before === "opening" || before === "listening") bar.current?.focus();
  }, [voice.at]);

  // a question that did not go through is put back, to send again
  useEffect(() => {
    if (about.failed) setWords((w) => w || about.failed || "");
  }, [about.failed]);
  useEffect(() => {
    if (about.gotIt) setHow("ask");
  }, [about.gotIt]);

  // what a person decided about an answer they doubted is told here, once
  const { shown } = about;
  useEffect(() => shown(), [shown]);

  // what was just asked, and its answer, come into sight with the bar under them
  const count = about.turns.length;
  const seen = useRef(count);
  const opened = useRef(false);
  useEffect(() => {
    // the talk scrolls in its own box: the last question goes to its top, so the answer under it is seen
    const box = log.current;
    const asked = [...(box?.querySelectorAll<HTMLElement>("[data-asked]") ?? [])].at(-1);
    if (box && asked && (!opened.current || count > seen.current || about.asking)) {
      const by = asked.getBoundingClientRect().top - box.getBoundingClientRect().top;
      box.scrollTo?.({
        top: box.scrollTop + by - 14,
        behavior: reduced || !opened.current ? "auto" : "smooth",
      });
    }
    opened.current = true;
    if (count > seen.current || about.asking)
      end.current?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
    seen.current = count;
  }, [count, about.asking, reduced]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (listening) return finish.current();
    if (!words.trim() || about.asking) return;
    voice.cancel();
    setUnheard(false);
    about.ask(words, how);
    setWords("");
  };
  // saying it back comes after it has been talked over, and only for a miss
  const canSayBack = missed && count > 0 && !about.gotIt && !about.asking && !spent && !listening;
  const problem =
    voice.at === "blocked"
      ? BLOCKED
      : about.asking || listening
        ? null
        : about.trouble
          ? TROUBLE[about.trouble]
          : about.failed
            ? TROUBLE.error
            : unheard && TROUBLE.quiet;
  return (
    <>
      {!!stuck?.length && count === 0 && !about.asking && !spent && (
        <div className={styles.stuck} role="group" aria-labelledby={`${id}-stuck`}>
          <p id={`${id}-stuck`}>You missed the same idea twice. Which step is not clear?</p>
          <div>
            {stuck.map((name, i) => (
              <button
                key={i}
                type="button"
                className={styles.back}
                onClick={() =>
                  about.ask(
                    `Step ${i + 1} is not clear to me${name ? `: ${name}` : ""}. Can you explain it another way?`
                  )
                }
              >
                {name ?? `Step ${i + 1}`}
              </button>
            ))}
          </div>
        </div>
      )}
      {about.verdicts.map((v) => (
        <div key={v.id} className={styles.talk} role="note">
          <p className={styles.asked}>
            <span className={styles.srOnly}>You asked: </span>
            {v.asked}
          </p>
          <p>{VERDICT[v.karmanWas]}</p>
          {v.words && (
            <p>
              <MathText text={raisePowers(v.words)} />
            </p>
          )}
        </div>
      ))}
      {(count > 0 || about.asking) && (
        <div
          ref={log}
          className={styles.talk}
          role="log"
          aria-label="Questions about this question"
        >
          {about.turns.map((t, i) => (
            <motion.p
              key={i}
              className={t.from === "student" ? styles.asked : styles.said}
              data-asked={t.from === "student" || undefined}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              // read once, as the line arrives; where it ends up never changes, so the page being drawn
              // again in the middle cannot leave a reply unseen
              initial={reduced || i < seen.current ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <span className={styles.srOnly}>
                {t.from === "student" ? "You asked: " : "Karman: "}
              </span>
              {t.from === "student" ? t.text : <Answer text={t.text} fresh={about.fresh === i} />}
            </motion.p>
          ))}
          {about.doubt && !about.asking && about.turns[count - 1]?.from === "karman" && (
            <LooksWrong at={about.turns[count - 1].doubt} press={() => about.doubt?.(count - 1)} />
          )}
          {about.asking && (
            <p className={styles.waiting} role="status" aria-label="Karman is answering">
              <i />
              <i />
              <i />
            </p>
          )}
        </div>
      )}
      <div ref={end} className={styles.end}>
        {canSayBack && (
          <button
            type="button"
            className={styles.back}
            onClick={() => {
              setHow(how === "back" ? "ask" : "back");
              field.current?.focus();
            }}
          >
            {how === "back" ? "Ask something else" : LABEL.back}
          </button>
        )}
        {problem && (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        )}
        {spent ? (
          <p className={styles.spent} role="status">
            No questions left today
          </p>
        ) : (
          <form
            ref={bar}
            tabIndex={-1}
            className={styles.bar}
            data-listening={listening || undefined}
            onSubmit={send}
            onKeyDown={(e) => {
              if (e.key !== "Escape" || !listening) return;
              e.stopPropagation();
              voice.cancel();
            }}
          >
            {listening ? (
              <>
                <Round label="Cancel" quiet reduced={reduced} onClick={voice.cancel}>
                  <path d="M6 6l12 12M18 6 6 18" />
                </Round>
                <VoiceLine level={voice.level} still={reduced} />
                <span className={styles.srOnly} role="status">
                  Karman is listening
                </span>
                {voice.secondsLeft !== null && (
                  <span className={styles.seconds}>{voice.secondsLeft}</span>
                )}
                <Round
                  key="send"
                  type="submit"
                  label="Send"
                  busy={voice.at === "opening"}
                  reduced={reduced}
                >
                  {UP}
                </Round>
              </>
            ) : (
              <>
                <label htmlFor={`${id}-ask`} className={styles.srOnly}>
                  {LABEL[how]}
                </label>
                <input
                  ref={field}
                  id={`${id}-ask`}
                  value={words}
                  maxLength={MOST}
                  placeholder={LABEL[how]}
                  autoComplete="off"
                  enterKeyHint="send"
                  onChange={(e) => setWords(e.target.value)}
                  // the quiz's own keys (letters pick an answer, arrows turn the page) are not for here
                  onKeyDown={(e) => e.stopPropagation()}
                />
                {about.left !== null && about.left <= 3 && !words && (
                  <span className={styles.left}>{about.left} left today</span>
                )}
                {words.trim() ? (
                  <Round key="ask" type="submit" label="Ask" busy={about.asking} reduced={reduced}>
                    {UP}
                  </Round>
                ) : voice.at === "speaking" ? (
                  <Round
                    key="stop"
                    label="Stop Karman talking"
                    quiet
                    reduced={reduced}
                    onClick={voice.cancel}
                  >
                    <rect x="7" y="7" width="10" height="10" rx="2" className={styles.solid} />
                  </Round>
                ) : (
                  mic && (
                    <Round
                      key="mic"
                      label={how === "back" ? "Say it out loud" : "Ask out loud"}
                      quiet
                      busy={about.asking}
                      reduced={reduced}
                      onClick={() => {
                        setUnheard(false);
                        voice.start();
                      }}
                    >
                      <rect x="9" y="3" width="6" height="11" rx="3" />
                      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
                    </Round>
                  )
                )}
              </>
            )}
          </form>
        )}
        {/* a student is told it is not a person before they type or speak (the AI provider's rule for
            products used by minors; Claude Duet, 2026-12-24) */}
        <p className={styles.note}>{AUTOMATED}</p>
      </div>
    </>
  );
}
