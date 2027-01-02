"use client";

// The command bar: Cmd K anywhere, or the Find button. Type a name, an email, a school or a page; the
// arrows move, Enter goes. Places and the things he does most are listed before he types.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useStill } from "@/lib/painting/useStill";
import { POP, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { BackCloses } from "@/app/dashboard/student/_portal/play/backCloses";
import { usePhone } from "@/app/school/_portal/usePhone";
import { WINDOW_OPENS } from "./hold";
import { ADMIN_MENU } from "./nav";
import { AdminIcon } from "./icons";
import { findEverything, type Found } from "./search-actions";
import ui from "./admin.module.css";
import ly from "./layers.module.css";
import cb from "./command.module.css";

interface Choice {
  key: string;
  title: string;
  detail: string;
  href: string;
  group: string;
}

const GROUP = {
  person: "People",
  lead: "Leads",
  applicant: "Applications",
  school: "Schools",
  class: "Classes",
  workshop: "Workshops",
} as const;

/** Pages inside a place, found by typing their name; the list before he types stays short. */
const INSIDE: Choice[] = [
  ["Applications", "People, applied to teach", "/admin/applications"],
  ["Ledger", "Money, every payment", "/admin/money?tab=ledger"],
  ["Due", "Money, what is coming in", "/admin/money?tab=due"],
  ["Growth", "Money", "/admin/money?tab=growth"],
  ["Tutor pay", "Money", "/admin/money?tab=pay"],
  ["Messages", "Leads, from families", "/admin/leads?tab=messages"],
  ["Reservations", "Leads, seats in a class", "/admin/leads?tab=seats"],
  ["Score reports", "Claims", "/admin/claims?tab=reports"],
  ["Guarantee", "Claims", "/admin/claims?tab=guarantee"],
  ["Pro claims", "Claims", "/admin/claims?tab=pro"],
].map(([title, detail, href]) => ({ key: href, title, detail, href, group: "Places" }));

const DOING: Choice[] = [
  {
    key: "do-review",
    title: "Review generated questions",
    detail: "One after another",
    href: "/admin/bank/review",
    group: "Do",
  },
  {
    key: "do-reports",
    title: "Questions students reported",
    detail: "Questions",
    href: "/admin/bank/reports",
    group: "Do",
  },
  {
    key: "do-workshops",
    title: "Set up a workshop",
    detail: "Workshops",
    href: "/admin/workshops",
    group: "Do",
  },
  {
    key: "do-remixes",
    title: "Look at the remixes",
    detail: "Questions",
    href: "/admin/bank/remixes",
    group: "Do",
  },
  {
    key: "do-messages",
    title: "Answer parents",
    detail: "Leads, messages",
    href: "/admin/leads?tab=messages",
    group: "Do",
  },
  {
    key: "do-claims",
    title: "Check claims and score reports",
    detail: "Claims",
    href: "/admin/claims",
    group: "Do",
  },
  {
    key: "do-place",
    title: "Place students in a class",
    detail: "Classes",
    href: "/admin/cohorts",
    group: "Do",
  },
  {
    key: "do-switch",
    title: "Hide or show generated questions",
    detail: "Settings",
    href: "/admin/settings",
    group: "Do",
  },
  {
    key: "do-viewas",
    title: "See the app as someone else",
    detail: "Settings",
    href: "/admin/settings#view-as",
    group: "Do",
  },
];

export default function CommandBar({
  open,
  close,
  go,
}: {
  open: boolean;
  close: () => void;
  go: (href: string) => void;
}) {
  const still = useStill();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  // the last answer: the words it was for, whether more people have them than are listed, and whether it came at all
  const [answer, setAnswer] = useState<{ term: string; more: boolean; ok: boolean } | null>(null);
  const [at, setAt] = useState(0);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const shut = useRef<HTMLButtonElement>(null);
  const phone = usePhone();

  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new Event(WINDOW_OPENS));
    setQ("");
    setFound([]);
    setAt(0);
    const from = document.activeElement;
    const t = window.setTimeout(() => input.current?.focus(), 30);
    return () => {
      window.clearTimeout(t);
      // closed: the keyboard is back where it was
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    };
  }, [open]);

  /* people, schools, classes and workshops, asked of the server a moment after typing stops */
  useEffect(() => {
    const term = q.trim();
    setAnswer(null);
    if (term.length < 2) return setFound([]);
    let old = false;
    const t = window.setTimeout(() => {
      start(async () => {
        const res = await findEverything({ q: term }).catch(() => null);
        if (old) return; // he typed on: another answer is coming
        setFound(res?.ok ? res.found : []);
        setAnswer({ term, more: Boolean(res?.ok && res.more), ok: Boolean(res?.ok) });
      });
    }, 160);
    return () => {
      old = true;
      window.clearTimeout(t);
    };
  }, [q]);

  const choices = useMemo<Choice[]>(() => {
    const term = q.trim().toLowerCase();
    const places: Choice[] = ADMIN_MENU.map((m) => ({
      key: m.href,
      title: m.label,
      detail: "Go to",
      href: m.href,
      group: "Places",
    }));
    const match = (c: Choice) => !term || `${c.title} ${c.detail}`.toLowerCase().includes(term);
    const all = found.map((f) => ({
      key: `${f.kind}-${f.id}`,
      title: f.title,
      detail: f.detail,
      href: f.href,
      group: GROUP[f.kind],
    }));
    const people = all.filter((c) => c.group === GROUP.person);
    return [
      ...people,
      ...(answer?.more
        ? [
            {
              key: "more-people",
              title: "More people",
              detail: `Everyone found by “${answer.term}”`,
              href: `/admin/people?q=${encodeURIComponent(answer.term)}`,
              group: GROUP.person,
            },
          ]
        : []),
      ...all.slice(people.length),
      ...DOING.filter(match),
      ...places.filter(match),
      ...(term ? INSIDE.filter(match) : []),
    ];
  }, [q, found, answer]);
  // said once the answer is in, and not at every letter
  const results = choices.filter((c) => c.key !== "more-people").length;
  const said = !answer
    ? ""
    : !answer.ok
      ? "People didn’t load. Type it again."
      : results
        ? `${results} ${results === 1 ? "result" : "results"}`
        : "Nothing by that name yet";

  useEffect(() => setAt(0), [choices.length]);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAt((a) => Math.min(choices.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAt((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && choices[at]) {
      e.preventDefault();
      go(choices[at].href);
    }
  };
  /* anywhere in the bar: Escape closes it, and Tab stays in it, between the field and Close (the
     choices are reached with the arrows) */
  const stay = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    e.preventDefault();
    const other = document.activeElement === input.current ? shut : input;
    other.current?.focus();
  };

  let lastGroup = "";
  return (
    <AnimatePresence>
      {open && (
        <>
          {phone && <BackCloses onBack={close} />}
          <motion.div
            className={ly.scrim}
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            className={cb.bar}
            role="dialog"
            aria-modal="true"
            aria-label="Find"
            onKeyDown={stay}
            initial={still ? false : { opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
            transition={still ? STILL : POP}
          >
            <div className={cb.field}>
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={key}
                placeholder="Name, school or page"
                aria-label="Find"
                aria-controls="admin-find-list"
                aria-activedescendant={choices[at] ? `find-${choices[at].key}` : undefined}
                role="combobox"
                aria-expanded="true"
                autoComplete="off"
                spellCheck={false}
              />
              {pending && <span className={cb.busy} aria-label="Searching" />}
              <button ref={shut} type="button" className={cb.esc} onClick={close}>
                Close
              </button>
            </div>
            <p className={ui.srOnly} role="status">
              {said}
            </p>
            <ul id="admin-find-list" className={cb.list} role="listbox">
              {choices.length === 0 && (
                <li className={cb.none}>
                  {said || (q.trim().length < 2 ? "Type one more letter" : "Looking")}
                </li>
              )}
              {choices.map((c, i) => {
                const head = c.group !== lastGroup ? c.group : null;
                lastGroup = c.group;
                const place = ADMIN_MENU.find((m) => m.href === c.href)?.place;
                return (
                  <li key={c.key} role="presentation">
                    {head && <p className={cb.group}>{head}</p>}
                    <button
                      id={`find-${c.key}`}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={i === at}
                      className={cb.choice}
                      onMouseMove={() => setAt(i)}
                      onClick={() => go(c.href)}
                    >
                      {place ? (
                        <span className={cb.icon}>
                          <AdminIcon place={place} size={22} />
                        </span>
                      ) : (
                        <span className={ui.avatar} aria-hidden="true">
                          {c.title.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className={ui.rowMain}>
                        <b>{c.title}</b>
                        <small>{c.detail}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
