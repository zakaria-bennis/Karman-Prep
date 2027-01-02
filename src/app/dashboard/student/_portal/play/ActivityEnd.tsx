"use client";
// Every activity's ending, one family (founder, 2026-11-19, the Homework-made option he took forward,
// moved out of the dev demo for the overnight build, 2026-11-22; reworked on his notes of 2026-12-23):
//   Left    the student's character, dressed as they have it, in a ring that fills to the result and
//           changes color as it goes (red, orange, yellow, green; gold only when every answer is
//           right), with the word for how it went in pixel letters on the card's corner (ResultWord.tsx); under it the big number,
//           each skill that moved (SkillPill.tsx) or the activity's own fact (endless's best run, a time
//           trial's pace, the challenge's multiplier, the strategy quiz's compass), the streak, and the
//           coins, which fly up into the corner by themselves, with a line for the skills tried for the first time.
//   Right   each answer as the quiz's own circle, lighting up in order as it did in the quiz, beside the
//           skill it was on (a time trial's as pacing bars; a set's, all on one skill, and a long endless
//           run's as circles alone). One missed the last time shows that day joined to today (ThenNow.tsx).
//   Next    one big button: in the answers' pane on a computer, at the foot of the screen on a phone. The
//           others are small, under the answers.
// No time or pace is shown for a skill set. With less motion asked for, nothing moves.
import { useLateTap } from "./useLateTap";
import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { confetti } from "@/components/shared/confetti";
import { prefersStill } from "@/lib/painting/motion";
import { isFirstTryLine } from "@/lib/coins/earn";
import { STRONG_LEVEL } from "@/lib/play/mastery";
import { formatClock, trialLevel } from "@/lib/student/time-trial";
import hw from "../homework.module.css";
import lib from "../library.module.css";
import { StreakLine } from "../flame/StreakFlame";
import { Icon } from "../practice";
import { Numeral } from "@/components/portal-kit/Numeral";
import { Steady } from "@/components/learn/Steady";
import { ChallengeResults, MultiplierRoll } from "./ChallengeResults";
import { Compass } from "./Compass";
import type { EndActions, EndView } from "./end-view";
import { EndCharacter, Frame, Go, Others, ringColor, toneOf, useCoins } from "./endParts";
import { Intro, type IntroKind } from "./intro/Intro";
import { takeCard } from "./intro/introKit";
import { unfold } from "./intro/unfold";
import { CardChange } from "./CardChange";
import { PaceBars } from "./PaceBars";
import { ResultWord } from "./ResultWord";
import { SkillPill, type Move } from "./SkillPill";
import { dayOf, ThenNow } from "./ThenNow";
import p from "./endParts.module.css";
import o from "./activityEnd.module.css";

// an ending has only some of the parts its timeline moves, and a part that is not there is no fault
gsap.config({ nullTargetWarn: false });

const R = 74;
const ROUND = 2 * Math.PI * R;

const VERDICT = {
  perfect: "Perfect",
  strong: "Strong",
  middle: "Getting there",
  tough: "Tough one",
} as const;

/** The share the ring fills to, and the big number under it. */
function measure(view: EndView): { share: number; big: string } {
  if (view.activity === "endless" && view.endless) {
    const { run, best } = view.endless;
    return { share: best > 0 ? Math.min(1, run / best) : run > 0 ? 1 : 0, big: String(run) };
  }
  const share = view.total ? view.right / view.total : 0;
  if (view.activity === "challenge" || view.activity === "strategy" || view.activity === "daily")
    return { share, big: `${view.right} of ${view.total}` };
  return { share, big: `${Math.round(share * 100)}%` };
}

export function verdictOf(view: EndView, share: number) {
  if (view.activity === "endless" && view.endless)
    return view.endless.newBest ? "New best!" : view.endless.run >= 10 ? "Nice run" : "Good try";
  if (view.activity === "trial" && view.trial)
    return view.trial.held
      ? view.trial.next < view.trial.multiplier
        ? `Level ${trialLevel(view.trial.next)} next`
        : `Level ${trialLevel(view.trial.multiplier)} held`
      : view.trial.timeUp
        ? "Out of time"
        : "Hold steady";
  if (view.activity === "review" && view.total > 0 && view.right === view.total)
    return view.total === 1 ? "Fixed" : `All ${view.total} fixed`;
  return VERDICT[toneOf(share)];
}

/** Under the bar's main button, at most this many others. */
const OTHERS = 2;

/** The next step, and the others, small. What is next on the student's day comes first, whatever the
 *  result (founder, 2026-12-23: what is next on the day, mistakes or not), with the mistakes one
 *  press away. The one exception is a tough set: its lesson comes first, since more questions on a skill
 *  they do not have yet teach little. Only steps with an action show. */
export function nextFor(view: EndView, share: number, a: EndActions) {
  type Step = { label: string; note?: string; onClick?: () => void };
  const done: Step = { label: "Done", onClick: a.done };
  const review: Step = { label: "Review mistakes", onClick: a.review };
  const missed = view.right < view.total;
  const tough = view.activity === "set" && toneOf(share) === "tough" && !!a.lesson;
  const plan: Step[] = (() => {
    switch (view.activity) {
      case "set": {
        const tone = toneOf(share);
        const lesson = { label: "Go to the lesson", onClick: a.lesson };
        const again = { label: tone === "tough" ? "Try again" : "Another set", onClick: a.again };
        // the day's next task already says "Next": two of them would be a puzzle
        const skill = {
          label: `Next: ${a.nextSkill?.name}`,
          onClick: a.next ? undefined : a.nextSkill?.go,
        };
        if (tone === "tough") return [lesson, again, review];
        if (tone === "middle") return [review, again, lesson];
        if (tone === "strong") return [again, review];
        // Gold is strong enough to go on to a weaker skill first; Platinum is one press beside it
        return (view.level?.to ?? 0) >= STRONG_LEVEL ? [skill, again] : [again, skill];
      }
      case "daily":
        return missed ? [review, done] : [done];
      case "challenge":
        return [{ label: "Review", onClick: a.review }, done];
      case "endless":
        return [{ label: "Go again", onClick: a.again }, review];
      case "trial":
        return missed
          ? [review, { label: "Next round", onClick: a.again }]
          : [{ label: "Next round", onClick: a.again }];
      case "strategy":
        return [{ label: "Start a skill set", onClick: a.practice }, done];
      case "review":
        // all put right: there may be nothing more to bring back, so the way on is new questions
        return missed
          ? [done, { label: "Review more", onClick: a.again }]
          : [{ label: "Start a skill set", onClick: a.practice }, done];
    }
  })();
  const onward: Step[] = a.next
    ? [
        {
          label: `Next: ${a.next.name}`,
          note: a.next.minutes
            ? `${a.next.lesson ? "Lesson, " : ""}${a.next.minutes} min`
            : undefined,
          onClick: a.next.go,
        },
      ]
    : [];
  // with somewhere to go, the X is the way out: Done is not said twice
  const rest = a.next ? plan.filter((s) => s !== done) : plan;
  const first = tough ? 1 : 0;
  const steps = [...rest.slice(0, first), ...onward, ...rest.slice(first)].filter(
    (s): s is Step & { onClick: () => void } => !!s.onClick
  );
  const main = steps[0] ?? { label: "Done", onClick: a.done };
  return {
    main,
    others: steps
      .slice(1)
      .filter((s) => s.label !== main.label)
      .slice(0, OTHERS),
  };
}

function Streak({ days }: { days: number }) {
  return (
    <span className={o.streak}>
      <StreakLine days={days} kept>
        <b>{days} day streak</b>
      </StreakLine>
    </span>
  );
}

/** The skills the pill plays: a set's own, or those that moved in a Daily 10 or a Domain quiz. */
function movesOf(view: EndView): Move[] {
  if (view.activity === "set") return view.level ? [view.level] : (view.moves ?? []);
  return view.activity === "daily" ? (view.moves ?? []) : [];
}

/** The activity's own fact. */
function factOf(view: EndView) {
  if (view.activity === "endless" && view.endless)
    return (
      <>
        <span className={o.factIcon}>
          <Icon name="endless" size={30} />
        </span>
        <b>Best {Math.max(view.endless.best, view.endless.run)}</b>
      </>
    );
  if (view.activity === "trial" && view.trial)
    return (
      <>
        <span className={o.factIcon}>
          <Icon name="trial" size={40} />
        </span>
        <b>
          {formatClock(view.trial.pace)} a question{" "}
          <small>SAT {formatClock(view.trial.testPace)}</small>
        </b>
      </>
    );
  if (view.activity === "strategy")
    return (
      <>
        <Compass size={44} swing />
        <b>Strategy</b>
      </>
    );
  return null;
}

export function ActivityEnd({
  view,
  actions,
  intro,
  onGone,
  noWorld,
  paused,
  onOpen,
}: {
  view: EndView;
  /** Keep the host's picture behind (the challenge's city) instead of the landscape. */
  noWorld?: boolean;
  actions: EndActions;
  /** Carry the last question (the player's quiz screen) into this ending. */
  intro?: { kind: IntroKind; card: HTMLElement | null };
  onGone?: () => void;
  /** Something sits over the ending (the challenge's Review): its keys are not the ending's. */
  paused?: boolean;
  /** Opens an answer's question with its explanation, by its place in the list: a review of mistakes. */
  onOpen?: (at: number) => void;
}) {
  useLateTap();
  const root = useRef<HTMLDivElement>(null);
  const ringSvg = useRef<SVGSVGElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const big = useRef<HTMLElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLElement>(null);
  const transition = intro?.card && !prefersStill() ? intro : null;
  const [begun, setBegun] = useState(!transition);
  /** The transition has the quiz's picture. Until then the quiz itself stays in sight, not this page. */
  const [taken, setTaken] = useState(!transition);
  const [shown, setShown] = useState(false);
  const [home, setHome] = useState(false);
  /** The answers light up one after another, after the cards' scene when there is one (founder, 2026-12-25);
   *  `replayed` once the last one has. */
  const [light, setLight] = useState(false);
  const [replayed, setReplayed] = useState(false);
  const { share, big: bigText } = measure(view);
  const tone = toneOf(view.activity === "endless" ? (view.endless?.newBest ? 1 : share) : share);
  const moves = movesOf(view);
  /** The cards that changed metal, or are at risk or safe again: their scene plays once the score is in, and then the pill takes the new levels,
   *  the coins fly and the answers light up. */
  const changed = moves.filter((m) => m.to !== m.from || m.risk);
  const fact = factOf(view);
  const { burst, coins } = useCoins(
    { coins: view.coins, wallet: view.wallet, unpaid: view.unpaid },
    corner,
    changed.length ? 0.8 : 2.4,
    begun && (!changed.length || shown)
  );
  const next = nextFor(view, share, actions);
  /** The gap between one answer lighting up and the next: all of them within a second and a half. */
  const each = Math.min(0.12, 1.5 / Math.max(1, view.answers.length));
  /** A row that shows an earlier miss beside today takes a little longer to play. */
  const back = view.answers.some((a) => a.missedAt);
  const final = ringColor(share);
  const tries = view.coinLines.find(isFirstTryLine);

  // with no transition, the player may take its quiz away at once
  useEffect(() => {
    if (!transition) onGone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // laid out before the first paint, so the ending is never seen in its place before it flies there
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !begun) return;
    const paint = (f: number) => {
      ring.current?.setAttribute("stroke-dashoffset", String(ROUND * (1 - f)));
      el.style.setProperty("--ring", ringColor(f));
      if (big.current && view.activity !== "endless" && bigText.endsWith("%"))
        big.current.textContent = `${Math.round(f * 100)}%`;
    };
    if (prefersStill()) {
      paint(share);
      const id = requestAnimationFrame(() => {
        setHome(true);
        setLight(true);
        setReplayed(true);
      });
      return () => cancelAnimationFrame(id);
    }
    paint(0);
    const at = { f: 0 };
    const line = gsap.timeline();
    const plan = unfold(
      transition?.kind ?? "none",
      el,
      line,
      ringSvg.current?.getBoundingClientRect(),
      (when, seconds) => {
        line.to(
          at,
          { f: share, duration: seconds, ease: "power2.inOut", onUpdate: () => paint(at.f) },
          when
        );
        if (share === 1)
          line.fromTo(
            ring.current,
            { strokeWidth: 10 },
            { strokeWidth: 14, duration: 0.25, yoyo: true, repeat: 1, ease: "power2.out" },
            when + seconds
          );
      }
    );
    line
      .fromTo(
        el.querySelectorAll("[data-about]"),
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.4, stagger: 0.06, ease: "power3.out" },
        plan.about
      )
      .call(() => setHome(true), [], plan.home)
      .call(() => setLight(true), [], plan.light)
      .call(
        () => setReplayed(true),
        [],
        plan.light + each * view.answers.length + (back ? 0.9 : 0.25)
      )
      // the word lands on the card's corner as the character celebrates: what is inside its h2 moves, since
      // GSAP folds an element's own `rotate` into what it writes, which would undo the slant
      .fromTo(
        el.querySelectorAll("[data-verdict] > svg"),
        { scale: 1.5, opacity: 0, rotation: 12, y: -10 },
        { scale: 1, opacity: 1, rotation: 0, y: 0, duration: 0.42, ease: "back.out(1.6)" },
        plan.home + 0.1
      )
      .call(
        () => el.querySelector("[data-verdict]")?.setAttribute("data-on", ""),
        [],
        plan.home + 0.55
      )
      .fromTo(
        [el.querySelector("[data-others]"), foot.current].filter(Boolean),
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, stagger: 0.1, ease: "back.out(1.5)" },
        changed.length ? plan.home + 0.6 : plan.next
      )
      .call(() => foot.current?.setAttribute("data-in", ""));
    return () => void line.kill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [begun]);

  // a good result: once home, the character celebrates and confetti bursts out of its ring
  useEffect(() => {
    if (!home || (tone !== "strong" && tone !== "perfect")) return;
    return confetti(hero.current, {
      look: "ending",
      pieces: tone === "perfect" ? 90 : 60,
      after: 0.15,
    });
  }, [home, tone]);

  // circles alone: a set's answers are all on the one skill the pill names, and a long run has no room
  const bare = view.answers.length > 12 || !view.answers.some((a) => a.skill);
  const lit = (i: number) => ({ "--at": `${(i * each).toFixed(3)}s` }) as CSSProperties;
  const challenge = view.activity === "challenge";
  return (
    <Frame
      title={view.title}
      corner={corner}
      wallet={view.wallet}
      onDone={actions.done}
      noWorld={noWorld}
      waiting={!taken}
    >
      {burst}
      {transition?.card && (
        <Intro
          kind={transition.kind}
          card={transition.card}
          target={ringSvg}
          onTaken={() => {
            // at once: the quiz goes in the same picture as its copy appears
            flushSync(() => setTaken(true));
            if (transition.card) takeCard(transition.card);
          }}
          onLanded={() => setBegun(true)}
          onGone={() => onGone?.()}
        />
      )}
      {begun && changed.length > 0 && !shown && (
        <CardChange moves={changed} after={2.9} onDone={() => setShown(true)} />
      )}
      <div
        className={`${lib.library} ${hw.homework} ${o.page}`}
        ref={root}
        data-held={!begun || undefined}
        data-light={(changed.length ? shown : light) || undefined}
        data-activity={view.activity}
        style={{ "--ring": final } as CSSProperties}
      >
        <section className={`${lib.glass} ${hw.side} ${o.side}`} data-pane aria-label="You">
          <div className={o.hero} ref={hero} data-hero>
            <div className={`${hw.ring} ${o.ring}`} data-gold={share === 1 || undefined}>
              <svg ref={ringSvg} viewBox="0 0 168 168" width="168" height="168" aria-hidden="true">
                <circle cx="84" cy="84" r={R} className={hw.track} />
                <circle
                  ref={ring}
                  cx="84"
                  cy="84"
                  r={R}
                  className={`${hw.fill} ${o.fill}`}
                  strokeDasharray={ROUND}
                  strokeDashoffset={ROUND}
                  transform="rotate(-90 84 84)"
                />
              </svg>
              {begun && (
                <span className={o.pop} data-pop>
                  <EndCharacter tone={tone} start={home} />
                </span>
              )}
            </div>
            <b className={o.percent} data-percent>
              <Steady widest={bigText}>
                <span ref={big}>
                  {bigText.endsWith("%") && view.activity !== "endless" ? "0%" : bigText}
                </span>
              </Steady>
            </b>
          </div>
          <ResultWord words={verdictOf(view, share)} />
          {view.activity === "trial" && view.trial && (
            <p className={o.sub} data-about>
              Level {trialLevel(view.trial.multiplier)}
            </p>
          )}
          {challenge ? (
            view.challenge && (
              <div data-about>
                <MultiplierRoll before={view.challenge.before} after={view.challenge.after} />
              </div>
            )
          ) : moves.length > 0 ? (
            // the cards' own scene plays first, and the pill takes the new levels as it goes
            <SkillPill
              moves={moves}
              begin={changed.length ? shown : replayed}
              before={changed.length ? 0 : undefined}
            />
          ) : (
            fact && (
              <p className={o.levelRow} data-about>
                {fact}
              </p>
            )
          )}
          {(view.streak || (view.coins > 0 && !challenge)) && (
            <div className={o.kept}>
              {view.streak && (
                <p className={o.levelRow} data-about>
                  <Streak days={view.streak.days} />
                </p>
              )}
              {view.coins > 0 && !challenge && (
                <p className={o.coinRow} data-about>
                  {coins}
                </p>
              )}
              {/* as paid, the multiplier in, like the chip it is part of */}
              {tries && view.coins > 0 && (
                <p className={o.triesRow} data-about>
                  {tries.label} <b>+{Math.round(tries.coins * view.multiplier)}</b>
                </p>
              )}
            </div>
          )}
        </section>

        <section className={`${lib.glass} ${hw.main} ${o.main}`} data-pane aria-label="Answers">
          {challenge ? (
            <ChallengeResults results={view.results ?? []} onLeave={actions.done} paused={paused} />
          ) : view.activity === "trial" && view.trial ? (
            <PaceBars answers={view.answers} trial={view.trial} />
          ) : (
            <ol
              className={bare ? o.discs : o.answers}
              data-few={(bare && view.answers.length <= 12) || undefined}
              aria-label={`${view.right} of ${view.total} right`}
            >
              {view.answers.map((a, i) => (
                <li
                  key={i}
                  className={bare ? undefined : o.answer}
                  data-answer
                  data-ok={a.ok || a.rescued || undefined}
                  style={lit(i)}
                >
                  <i className={o.num} data-rescued={a.rescued || undefined}>
                    <Numeral n={i + 1} />
                  </i>
                  {!bare && (
                    <b>
                      {a.skill ?? view.title}
                      {a.review && <small>Review</small>}
                    </b>
                  )}
                  <span className="sr-only">
                    {a.rescued ? "Put right" : a.ok ? "Correct" : "Missed"}
                    {!bare &&
                      a.missedAt &&
                      !onOpen &&
                      `, missed the last time: ${dayOf(a.missedAt)}`}
                  </span>
                  {!bare && a.missedAt && !onOpen && (
                    <ThenNow missedAt={a.missedAt} ok={a.ok || !!a.rescued} />
                  )}
                  {!bare && (!a.missedAt || onOpen) && (
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                      {a.ok || a.rescued ? (
                        <path pathLength="1" d="M5 12.500l4.500 4.500L19 7.500" />
                      ) : (
                        <path pathLength="1" d="M7 7l10 10M17 7L7 17" />
                      )}
                    </svg>
                  )}
                  {!bare && onOpen && (
                    <button
                      type="button"
                      className={o.open}
                      aria-label={`Question ${i + 1}: see the explanation`}
                      onClick={() => onOpen(i)}
                    >
                      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                        <path d="M8 5l5 5-5 5" />
                      </svg>
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
          {next.others.length > 0 && <Others links={next.others} />}
        </section>

        <nav
          className={p.foot}
          ref={foot}
          data-held={!begun || undefined}
          data-fit={!!onOpen || undefined}
          aria-label="Next"
        >
          <Go onClick={next.main.onClick} note={next.main.note}>
            {next.main.label}
          </Go>
        </nav>
      </div>
    </Frame>
  );
}
