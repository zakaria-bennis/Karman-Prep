"use client";

// The first-visit tour (founder, 2026-12-19): a welcome that celebrates the tutor joining, then a
// guide that has the tutor do each step themself on a practice class (nothing is done for them):
// open the class, pick a student, tick a weak spot, assign. It ends on bringing real students in.
// The practice students live in this file and in the page's memory only: nothing is read from or
// written to the server, and they are gone when the tour ends. One time: tutor_settings keeps when
// the welcome was answered and when the tour was finished (settings-actions.ts actionTour).
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PortalIcon, type PortalIconName } from "@/components/portal/icons";
import { formOfShown } from "@/lib/exams/placement";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { AssignSkill, AssignStudent, AssignView } from "@/lib/tutor-portal/assign-view";
import Assign from "./Assign";
import { Confetti, Initials } from "./AssignParts";
import { Head } from "./Bits";
import a from "./assign.module.css";
import { land, say } from "./keptFocus";
import type { TourPlace } from "./useTour";
import kit from "@/components/portal-kit/kit.module.css";
import t from "./tutor.module.css";
import s from "./tour.module.css";

/** An outside tutor has no classes, so their tour opens none. */
const steps = (kind: "staff" | "affiliate") => (kind === "staff" ? 5 : 4);
/** The last step, on a real page (Shell.tsx). */
export const lastStep = (kind: "staff" | "affiliate") => ({ step: steps(kind), of: steps(kind) });

const FOUR: Record<"staff" | "affiliate", [PortalIconName, string, string][]> = {
  staff: [
    ["today", "Today", "Your next session and what to teach."],
    ["students", "Students", "Each class and student."],
    ["homework", "Homework", "Pick a student, see their weak spots, assign."],
    ["calendar", "Schedule", "Your sessions and your open hours."],
  ],
  affiliate: [
    ["students", "Students", "What each one needs next."],
    ["calendar", "Schedule", "Your sessions, with the link to join."],
    ["homework", "Homework", "Assign everyone theirs in one press."],
    ["code", "Code", "The link that brings your students in."],
  ],
};

/** A phone's menu has no room for these: they are reached from Account (Shell.tsx). */
const IN_ACCOUNT = new Set(["Homework", "Code"]);

/** The welcome, once, over the portal. Either answer closes it for good. */
export function Welcome({
  first,
  kind,
  phone,
  onStart,
  onSkip,
}: {
  first: string;
  kind: "staff" | "affiliate";
  /** The menu is the phone's bar. */
  phone?: boolean;
  onStart: () => void;
  onSkip: () => void;
}) {
  const start = useRef<HTMLButtonElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    start.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onSkip();
      if (e.key !== "Tab") return;
      // Tab stays on the card, between its two answers: the page behind is not to be used yet
      e.preventDefault();
      (document.activeElement === start.current ? skip : start).current?.focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onSkip]);
  return (
    <div className={s.veil}>
      <div
        className={`${t.glass} ${s.card}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-hi"
      >
        <div className={s.burst}>
          <Confetti />
        </div>
        <h2 id="tour-hi">Welcome to Karman, {first}</h2>
        <p>You are now part of the future of tutoring.</p>
        <p className={s.mute}>Here are four things you will use every week.</p>
        <ul className={s.four}>
          {FOUR[kind].map(([icon, name, line]) => (
            <li key={name}>
              <span>
                <PortalIcon name={icon} size={24} />
              </span>
              <span>
                <b>{name}</b>
                <small>
                  {line}
                  {phone && IN_ACCOUNT.has(name) && " Find it in Account."}
                </small>
              </span>
            </li>
          ))}
        </ul>
        <button ref={start} type="button" className={kit.go} onClick={onStart}>
          Show me around
        </button>
        <button ref={skip} type="button" className={kit.quiet} onClick={onSkip}>
          I&apos;ll look around myself
        </button>
      </div>
    </div>
  );
}

/** The guide card: where the tutor is in the tour, and the one thing to press next. */
export function Guide({
  step,
  of,
  title,
  line,
  button,
  onEnd,
}: {
  step: number;
  of: number;
  title: string;
  line: string;
  button?: { name: string; go: () => void };
  /** Leave the tour for now; Account still offers it. */
  onEnd?: () => void;
}) {
  const id = useId();
  const name = useRef<HTMLHeadingElement>(null);
  const press = useRef<HTMLButtonElement>(null);
  // what it was opened with is gone, so the keyboard comes to the card, which is read out
  useEffect(() => land(name.current), []);
  // from step to step it stays on the practice class, and what to do next is said
  const words = `${title}. ${line}`;
  const heard = useRef(words);
  const last = !!button;
  useEffect(() => {
    if (heard.current === words) return;
    heard.current = words;
    say(words);
    // the one thing left to press, after what the page itself starts on
    if (!last) return;
    const id = requestAnimationFrame(() => press.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [words, last]);
  const out = onEnd ?? button?.go;
  const leave = useRef(out);
  useEffect(() => {
    leave.current = out;
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // a box or a menu that is open is closed first, and a search is cleared
      const typed = e.target instanceof HTMLInputElement && e.target.value !== "";
      if (typed || document.querySelector("[role='dialog'], [role='menu']")) return;
      leave.current?.();
    };
    // before the box hears it, and is gone
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  return (
    <aside className={`${t.glass} ${s.guide}`} aria-label="Tour">
      <div className={s.dots} aria-hidden="true">
        {Array.from({ length: of }, (_, i) => (
          <i key={i} data-on={i < step || undefined} />
        ))}
      </div>
      <h2 ref={name} aria-describedby={id}>
        {title}
      </h2>
      <p id={id}>{line}</p>
      {button && (
        <button ref={press} type="button" className={kit.go} onClick={button.go}>
          {button.name}
        </button>
      )}
      {onEnd && (
        <button type="button" className={kit.quiet} onClick={onEnd}>
          End tour
        </button>
      )}
    </aside>
  );
}

/** The page beside the guide: clear of the card on a wide screen, under it on a narrow one. */
export function TourFrame({ guide, children }: { guide: ReactNode; children: ReactNode }) {
  return (
    <div className={s.frame}>
      {guide}
      {children}
    </div>
  );
}

// ---- the practice class: invented students, held here and nowhere else ----
const byId = (id: string) => SKILLS72.find((k) => k.id === id) ?? SKILLS72[0];
const named = (start: string) => SKILLS72.find((k) => k.name.startsWith(start)) ?? SKILLS72[0];
const TRANSITIONS = named("Transitions");
const RATIOS = named("Ratios");
const LINEAR = named("Linear equations");
const BOUNDARIES = named("Boundaries");
const CENTRAL = named("Central ideas");
const E3 = formOfShown(3);
const skill = (id: string, students: number | null): AssignSkill => ({
  id,
  name: byId(id).name,
  students,
});
const practice = (name: string, total: number, start: number, weak: string[]): AssignStudent => ({
  id: `practice-${name}`,
  clerkId: `practice-${name}`,
  name,
  first: name.split(" ")[0],
  last: { total, form: E3 },
  start,
  weak: weak.map((id) => skill(id, null)),
  weakFrom: E3,
  taken: [formOfShown(1), formOfShown(2), E3],
  locked: [],
  next: formOfShown(4),
  open: [],
});
const PRACTICE: AssignView = {
  forms: Array.from({ length: 20 }, (_, i) => formOfShown(i + 1)),
  students: [
    practice("Amara Okafor", 1340, 1210, [RATIOS.id, CENTRAL.id]),
    practice("Leo Martinez", 1190, 1050, [TRANSITIONS.id, LINEAR.id, BOUNDARIES.id]),
    practice("Priya Nair", 1310, 1180, [RATIOS.id, TRANSITIONS.id]),
    practice("Ethan Brooks", 1240, 1120, [LINEAR.id, BOUNDARIES.id]),
    practice("Hana Suzuki", 1360, 1250, [BOUNDARIES.id, CENTRAL.id]),
    practice("Maya Reyes", 1240, 1100, [TRANSITIONS.id, RATIOS.id]),
  ],
  group: {
    lastForm: E3,
    average: 1280,
    finished: 6,
    weak: [skill(TRANSITIONS.id, 3), skill(RATIOS.id, 3), skill(BOUNDARIES.id, 3)],
    next: formOfShown(4),
    taken: [formOfShown(1), formOfShown(2), E3],
  },
};
const CLASS = "Tuesday class";
/** The practice class meets the coming Tuesday at 7:00 PM on the tutor's own clock. */
const nextTuesday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((9 - d.getDay()) % 7 || 7));
  d.setHours(19, 0, 0, 0);
  return d.toISOString();
};

type Step = "open" | "who" | "tick" | "send" | "sent";
const GUIDE: Record<Step, { step: number; title: string; line: string }> = {
  open: { step: 1, title: "Open a class", line: `Press ${CLASS}.` },
  who: { step: 2, title: "Pick a student", line: "Press Leo Martinez." },
  tick: { step: 3, title: "Tick a weak spot", line: `Press ${TRANSITIONS.name}.` },
  send: { step: 4, title: "Assign", line: "Press the Assign button below." },
  sent: { step: 4, title: "Assigned", line: "It now shows in the student's Homework." },
};

/** The steps before the last, on the practice students. `onNext` leads to the last one, on a real page. */
export function TourRun({
  kind,
  place,
  onNext,
  onEnd,
}: {
  kind: "staff" | "affiliate";
  /** What is open, which the browser's Back steps through (useTour.ts). */
  place: TourPlace;
  onNext: () => void;
  onEnd: () => void;
}) {
  const classes = kind === "staff";
  const [did, setDid] = useState<Exclude<Step, "open">>("who");
  const [demo] = useState(() => ({
    view: classes ? PRACTICE : { ...PRACTICE, group: null },
    nextAt: nextTuesday(),
  }));
  // what is on the screen: Back may have gone from the homework to the list, or to the class
  const step: Step =
    classes && !place.opened ? "open" : place.narrow && !place.detail.on ? "who" : did;
  const g = GUIDE[step];
  const guide = (
    <Guide
      {...g}
      step={classes ? g.step : g.step - 1}
      of={steps(kind)}
      button={step === "sent" ? { name: "Next", go: onNext } : undefined}
      onEnd={onEnd}
    />
  );
  if (step === "open")
    return (
      <TourFrame guide={guide}>
        <div className={t.page}>
          <Head title="Students" />
          <section className={t.glass} aria-labelledby="tour-classes">
            <h2 id="tour-classes">Classes</h2>
            <ul className={a.who}>
              <li>
                <button
                  type="button"
                  className={a.person}
                  onClick={() => {
                    setDid("who");
                    place.detail.set(false);
                    place.open(true);
                  }}
                >
                  <Initials name="All" all />
                  <span>
                    <b>{CLASS}</b>
                    <small>{PRACTICE.students.length} students</small>
                  </span>
                  <span>{PRACTICE.group?.average}</span>
                </button>
              </li>
            </ul>
          </section>
        </div>
      </TourFrame>
    );
  return (
    <TourFrame guide={guide}>
      <Assign
        title="Assign"
        back={classes ? { label: CLASS, go: () => place.open(false) } : undefined}
        source={{ clerkIds: [] }}
        start={classes ? "all" : undefined}
        detail={place.detail}
        demo={{
          ...demo,
          onStep: (what) =>
            setDid((now) => {
              if (what === "sent") return "sent";
              // someone else chosen: nothing is ticked for them yet
              if (what === "who") return "tick";
              if (what === "tick") return now === "tick" ? "send" : now;
              return now === "send" ? "tick" : now;
            }),
        }}
      />
    </TourFrame>
  );
}
