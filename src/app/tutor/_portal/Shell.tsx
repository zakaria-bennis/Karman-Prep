"use client";

// The tutor portal (/tutor): the student portal's world and menu (its glass, rail, phone bar, lens
// and springs, from ../../dashboard/student/_portal), with the tutor's own pages.
//   ?page=today|students|schedule|homework|statuses|chat|pay|code|account   a page
//   ?student=<clerk id>                                    one student's page
//   ?session=<booking id>                                  a Private session in session mode
//   ?class=<cohort id>                                     a class's page
//   ?page=account&setup=<service, or 1>                    connecting Zoom and a calendar, step by step
//   ?page=chat&with=<clerk id>                             Chat, open on that student's chat
// A Karman tutor's menu: Today, Students, Schedule, Chat, Pay. An affiliate tutor's: Today, Students,
// Schedule, Homework, Statuses, Code.
import { useHoverRail } from "@/components/portal-kit/useHoverRail";
import { useOnePress } from "./onePress";
import { useChatNews } from "./useChatNews";
import { Refresh, usePortalData, useQuietRefresh } from "./useQuietRefresh";
import { useAddress } from "./useAddress";
import { FirstHomework } from "./useHomework";
import { KeptZone } from "./useWhen";
import { openHere } from "@/app/dashboard/student/_portal/backSteps";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { usePathname } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import styles from "@/app/dashboard/student/_portal/shell.module.css";
import { useChat, type Thread } from "@/app/dashboard/student/_portal/chatStore";
import { steppingOff } from "@/app/dashboard/student/_portal/play/backCloses";
import { AccountMenu } from "@/app/dashboard/student/_portal/More";
import { useKeptMode, useRailNow } from "@/app/dashboard/student/_portal/useShellEffects";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { useBarWidth } from "@/app/dashboard/student/_portal/useBar";
import { cellCss, formsFor, lensAt, type NavForm } from "@/components/portal-kit/navForms";
import { POP, SLIDE, STILL, OPEN } from "@/app/dashboard/student/_portal/shellMotion";
import { kitRoot } from "@/components/portal-kit/kit";
import { TUTOR_AFFILIATE_PLAN } from "@/lib/marketing/offer";
import { useStill } from "@/lib/painting/useStill";
import type { StudentHomework } from "@/lib/tutor-portal/homework-list";
import type { TutorData } from "@/lib/tutor-portal/types";
import { Mark, type TutorPage } from "./marks";
import type { Where } from "./go";
import { Face, TutorProvider } from "./tutorData";
import Today from "./Today";
import Students from "./Students";
import { forgetPlace } from "./studentsPlace";
import StudentPage from "./StudentPage";
import SessionLater, { useSessionAhead } from "./SessionLater";
import ClassPage from "./ClassPage";
import Schedule from "./Schedule";
import Homework from "./Homework";
import OwnStatuses from "./OwnStatuses";
import Pay from "./Pay";
import Code from "./Code";
import Account from "./Account";
import Setup from "./Setup";
import { Guide, TourFrame, TourRun, Welcome, lastStep } from "./Tour";
import { useTour, type Tour } from "./useTour";
import { Said, land, useKeptFocus } from "./keptFocus";
import { actionTour } from "./settings-actions";
import TutorChat from "./TutorChat";
import kept from "./keptFocus.module.css";
import t from "./tutor.module.css";

const LABEL: Record<TutorPage, string> = {
  today: "Today",
  students: "Students",
  schedule: "Schedule",
  homework: "Homework",
  statuses: "Statuses",
  chat: "Chat",
  pay: "Pay",
  code: "Code",
  account: "Account",
};

/** The menus: the desktop's rail and the phone's bar. On a phone the profile picture is last. */
const MENUS = {
  staff: {
    rail: ["today", "students", "schedule", "homework", "chat", "pay"],
    bar: ["today", "students", "schedule", "chat", "account"],
    home: "today",
  },
  affiliate: {
    rail: ["today", "students", "schedule", "homework", "statuses", "code"],
    // Homework and the code are reached from Account on a phone, as Pay is
    bar: ["today", "students", "schedule", "statuses", "account"],
    home: "today",
  },
} as const satisfies Record<
  string,
  { rail: readonly TutorPage[]; bar: readonly TutorPage[]; home: TutorPage }
>;

function Shell({ data }: { data: TutorData }) {
  const refresh = useQuietRefresh();
  const [q, moveTo] = useAddress(useCallback(() => refresh("moved"), [refresh]));
  const onePress = useOnePress();
  useKeptFocus();
  // the portal's own address: /tutor, or a sample page of it (src/app/dev/tutor-tour)
  const path = usePathname() || "/tutor";
  const still = useStill();
  const menu = MENUS[data.kind];
  // null until the screen is known: both menus are drawn meanwhile and CSS shows one (navForms.ts)
  const railNow = useRailNow();
  const rail = railNow === true;
  // light or dark: the one choice this browser keeps for every screen, dark when none (founder,
  // 2026-11-18); a picture's ?night= look wins and is not kept
  const night = q.get("night");
  const look = night === null ? null : night === "0" ? "light" : "dark";
  const [dark, setDark] = useKeptMode(look);
  const [account, setAccount] = useState(false);
  // the first-visit tour (Tour.tsx): the welcome opens once; the tour is taken once
  const { tour, setTour, place, start, leave } = useTour(
    data.tour === "new" && !data.readOnly ? "welcome" : null
  );
  const [toured, setToured] = useState(data.tour === "done" || data.readOnly);
  const answer = (yes: boolean) => {
    void actionTour({ mark: "offered" }).catch(() => {});
    if (yes) start();
    else setTour(null);
  };
  /* the desktop rail: closed to its icons, open over the page on hover (useHoverRail.ts) */
  const hoverRail = useHoverRail(rail, account);

  const asked = q.get("page") as TutorPage | null;
  const all: readonly TutorPage[] = [...menu.rail, ...menu.bar];
  const page: TutorPage = asked && all.includes(asked) ? asked : menu.home;
  const student = q.get("student");
  const session = q.get("session");
  const klass = q.get("class");

  /** Every move is a new address, so Back in the browser steps back through the portal. */
  /** Pressing Homework opens it afresh: from Assign, which it opens in its own place, it leads back. */
  const [visits, setVisits] = useState(0);
  const go = useCallback(
    function move(to: Where, after: Tour = null): void {
      // a box that has just closed is taking its step back: first that
      if (steppingOff(() => move(to, after)) || leave(() => move(to, after))) return;
      // another page chosen in the menu leaves the tour, which Account still offers
      setTour((now) => (now === "run" ? null : now));
      if (after) setTour(after);
      if (to.page && to.page !== "students") forgetPlace();
      const next = new URLSearchParams();
      if (to.page && to.page !== menu.home) next.set("page", to.page);
      if (to.student) next.set("student", to.student);
      if (to.session) next.set("session", to.session);
      if (to.class) next.set("class", to.class);
      if (to.chatWith) next.set("with", to.chatWith);
      if (to.family) next.set("family", to.family);
      if (to.view) next.set("view", to.view);
      if (to.status) next.set("status", to.status);
      if (to.setup) next.set("setup", "1");
      if (to.reviewed) next.set("reviewed", String(to.reviewed));
      if (q.get("night") === "0") next.set("night", "0");
      const s = next.toString();
      const url = s ? `${path}?${s}` : path;
      // the page opens at the press, from what is already here, and is read afresh once it is on the screen
      // (useAddress.ts): a read asked for with the new address held the page back until the server had answered
      const here = url === `${window.location.pathname}${window.location.search}`;
      const again = () => to.page === "homework" && setVisits((n) => n + 1);
      // what it opened are steps of its own (useAssignOpen.ts): it goes back over them
      const steps = here ? openHere("homework").length : 0;
      if (steps) {
        window.addEventListener("popstate", again, { once: true });
        return window.history.go(-steps);
      }
      again();
      if (here) refresh("moved");
      else {
        window.history.pushState(null, "", url);
        moveTo(s);
      }
      window.scrollTo({ top: 0 });
    },
    [refresh, moveTo, setTour, leave, q, menu.home, path]
  );

  // a chat read on this page loses its mark at once: the live chat holds its newest message, and none unread
  const chats = useChat();
  const readHere = (open: Thread | undefined, c: { at: string }) =>
    !!open && open.unread === 0 && (open.msgs.at(-1)?.at ?? 0) >= Date.parse(c.at);
  const withThem = (c: TutorData["unread"][number]) => {
    const who = [...data.students, ...(data.closed ?? [])].find((x) => x.id === c.studentId);
    return who && chats.threads.find((x) => x.peerId === who.clerkId);
  };
  const ofClass = (c: NonNullable<TutorData["unreadClasses"]>[number]) =>
    chats.threads.find((x) => x.kind === c.kind && x.channelId === c.channelId);
  /** Messages not read yet, on Chat's picture. */
  const unread =
    data.unread.reduce((n, c) => n + (readHere(withThem(c), c) ? 0 : c.count), 0) +
    (data.unreadClasses ?? []).reduce((n, c) => n + (readHere(ofClass(c), c) ? 0 : c.count), 0) +
    (data.families ?? []).reduce((n, f) => n + f.unread, 0);
  // the tour's practice class is on Students, whichever page it was started from
  const lit: TutorPage = tour === "run" || student || klass ? "students" : page;
  /** One form of the menu: its items, and the lit one's place in them. A page the phone's bar has no
   *  picture for (Pay) lights the profile picture it is reached from. */
  const formOf = (form: NavForm) => {
    const items: readonly TutorPage[] = form === "rail" ? menu.rail : menu.bar;
    const found = items.indexOf(lit);
    return { items, at: found >= 0 ? found : items.indexOf("account") };
  };
  // the form the scripts drive: the rail, also while the screen is not known
  const { items, at } = formOf(railNow === false ? "bar" : "rail");

  /* the lens: the lit glass under the current item, moved by a spring */
  const list = useRef<HTMLUListElement>(null);
  const barList = useRef<HTMLUListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const w = useMotionValue(64);
  const left = useTransform([x, w], ([c, width]: number[]) => c - width / 2);
  const placed = useRef(false);
  const barW = useBarWidth(barList, railNow !== false);
  const count = items.length;
  const send = useCallback(
    (i: number) => {
      const slot = barW / count;
      const to = rail
        ? (() => {
            const li = list.current?.querySelectorAll<HTMLLIElement>("li[data-item]")[i];
            return { x: 0, y: li?.offsetTop ?? 0, w: li?.offsetWidth ?? 64 };
          })()
        : { x: slot * i + slot / 2, y: 0, w: slot };
      const how = still || !placed.current ? STILL : SLIDE;
      animate(x, to.x, how);
      animate(y, to.y, how);
      animate(w, to.w, how);
      placed.current = true;
    },
    [barW, count, rail, still, x, y, w]
  );
  useLayoutEffect(() => {
    if (at >= 0 && railNow !== null) send(at); // never slid from the rail's place to the bar's
  }, [at, send, railNow]);
  useEffect(() => {
    placed.current = false;
  }, [rail]);

  /* a page that opens has the keyboard on its name, unless it put it somewhere itself: left in the menu, the
     menu stays open over the page */
  const main = useRef<HTMLElement>(null);
  const toName = () => land(main.current?.querySelector("h1"));
  const open = [page, student, session, klass, visits].join(" ");
  const was = useRef(open);
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (!main.current?.contains(document.activeElement)) toName();
  }, [open]);

  const who = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!account) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAccount(false);
      who.current?.focus();
    };
    const away = (e: PointerEvent) =>
      !(e.target as Element).closest("[data-account]") && setAccount(false);
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", away);
    };
  }, [account]);

  useSessionAhead();
  const chooseDark = setDark;

  const body =
    session && student ? (
      <SessionLater clerkId={student} bookingId={session} onGo={go} />
    ) : student ? (
      <StudentPage clerkId={student} onGo={go} statuses={q.get("view") === "statuses"} />
    ) : klass ? (
      <ClassPage cohortId={klass} onGo={go} />
    ) : page === "today" ? (
      <Today onGo={go} />
    ) : page === "students" ? (
      <Students onGo={go} />
    ) : page === "schedule" ? (
      <Schedule onGo={go} />
    ) : page === "homework" ? (
      <Homework key={visits} onGo={go} />
    ) : page === "statuses" ? (
      <OwnStatuses open={q.get("status")} onGo={go} />
    ) : page === "chat" ? (
      <TutorChat
        rail={rail}
        with={q.get("with")}
        family={q.get("family")}
        statuses={q.get("view") === "statuses"}
        open={q.get("status")}
        reviewed={Number(q.get("reviewed")) || 0}
        onGo={go}
      />
    ) : page === "pay" ? (
      <Pay onGo={go} />
    ) : page === "code" ? (
      <Code onGo={go} />
    ) : q.has("setup") ? (
      <Setup at={q.get("setup")!} onGo={go} />
    ) : (
      <Account dark={dark} onDark={chooseDark} onGo={go} onTour={toured ? undefined : start} />
    );

  return (
    <div
      className={`kp-shell ${portalFontVars} ${styles.shell} ${t.tutor} ${kept.kept}`}
      data-mode={dark ? "dark" : "light"}
      data-notice-low
      onClickCapture={onePress}
      suppressHydrationWarning
    >
      <KeptModeScript look={look} />
      <EarlyTaps />
      <PortalPlace />
      <motion.nav
        className={styles.nav}
        aria-label="Tutor portal"
        {...hoverRail.navProps}
        transition={still ? STILL : OPEN}
      >
        {formsFor(railNow).map((form) => {
          const onBar = form === "bar";
          const { items, at } = formOf(form);
          const n = items.length;
          // the bar's lens is placed by CSS until the bar has measured itself
          const early = onBar ? !(railNow === false && barW > 0) : railNow === null;
          return (
            <ul
              key={form}
              ref={onBar ? barList : list}
              className={styles.items}
              data-form={form}
              data-placed={(onBar && railNow === false) || undefined}
            >
              <motion.li
                className={styles.lens}
                data-off={at < 0 || undefined}
                style={lensAt(form, at, n, early, { y, left, w })}
                aria-hidden="true"
              />
              {items.map((item, i) => (
                <motion.li
                  key={`${form} ${item}`}
                  data-item
                  initial={false}
                  animate={onBar ? cellCss(i, n) : undefined}
                  transition={STILL}
                >
                  <motion.button
                    type="button"
                    className={styles.item}
                    aria-current={i === at ? "page" : undefined}
                    aria-label={
                      item === "chat" && unread > 0 ? `${LABEL[item]}, ${unread} new` : LABEL[item]
                    }
                    whileTap={{ scale: still ? 1 : 0.9 }}
                    transition={POP}
                    onClick={() => {
                      go({ page: item });
                      // already on it: nothing opens, and the keyboard still goes to the page
                      if (i === at) toName();
                    }}
                  >
                    <motion.span
                      className={styles.art}
                      animate={{ scale: i === at ? 1.12 : 1 }}
                      transition={still ? STILL : POP}
                    >
                      {item === "account" ? (
                        <span className={styles.mine}>
                          <Face name={data.name} size={28} />
                        </span>
                      ) : (
                        <Mark name={item} />
                      )}
                      {item === "chat" && unread > 0 && (
                        <i className={styles.badge} aria-hidden="true">
                          {Math.min(unread, 99)}
                        </i>
                      )}
                    </motion.span>
                    <span className={styles.word} data-word>
                      {LABEL[item]}
                    </span>
                  </motion.button>
                </motion.li>
              ))}
            </ul>
          );
        })}
        <button
          type="button"
          ref={who}
          className={styles.who}
          data-account
          aria-label={`${data.name}, account`}
          aria-haspopup="menu"
          aria-expanded={account}
          onClick={() => setAccount(!account)}
        >
          <span className={styles.face} aria-hidden="true">
            <b>
              <Face name={data.name} size={34} />
            </b>
          </span>
          <span className={styles.word}>
            {data.name}
            <small>{data.kind === "staff" ? "Karman tutor" : TUTOR_AFFILIATE_PLAN.name}</small>
          </span>
        </button>
      </motion.nav>

      <AccountMenu
        open={account && rail}
        still={still}
        dark={dark}
        onDark={chooseDark}
        onSettings={() => (go({ page: "account" }), setAccount(false))}
        onClose={() => setAccount(false)}
      />

      <main ref={main} className={styles.main} style={{ "--text-k": 1 } as CSSProperties}>
        {/* the shared kit's tokens (levels, tones) for every page but Chat, which is the student's own */}
        {tour === "run" ? (
          <div className={kitRoot}>
            <TourRun
              kind={data.kind}
              place={place}
              onEnd={() => setTour(null)}
              onNext={() => go({ page: data.kind === "affiliate" ? "code" : "students" }, "last")}
            />
          </div>
        ) : tour === "last" && lit === (data.kind === "affiliate" ? "code" : "students") ? (
          <TourFrame
            guide={
              <Guide
                {...lastStep(data.kind)}
                title={data.kind === "affiliate" ? "Bring your students" : "Your students"}
                line={
                  data.kind === "affiliate"
                    ? "Press Share link and send it to them."
                    : "Your own classes and students appear here."
                }
                button={{
                  name: "Done",
                  go: () => {
                    void actionTour({ mark: "seen" }).catch(() => {});
                    setToured(true);
                    setTour(null);
                  },
                }}
              />
            }
          >
            <div className={kitRoot}>{body}</div>
          </TourFrame>
        ) : !student && !klass && page === "chat" ? (
          body
        ) : (
          <div className={kitRoot}>{body}</div>
        )}
      </main>
      <Said />
      {tour === "welcome" && (
        <Welcome
          first={data.first}
          kind={data.kind}
          phone={railNow === false}
          onStart={() => answer(true)}
          onSkip={() => answer(false)}
        />
      )}
    </div>
  );
}

/** The tutor portal, given everything the server read for the signed-in tutor. */
export default function TutorPortal(of: {
  data: TutorData;
  /** Whose portal it is (clerk id). */
  viewer?: string;
  /** The zone this tutor's browser was last in: the hours on the first picture are in it (useWhen.ts). */
  zone?: string | null;
  /** Every student's homework, when the page was opened on Homework (firstHomework.ts). */
  homework?: StudentHomework[] | null;
  /** Made-up data, never read again. */
  sample?: boolean;
}) {
  const [data, refresh, lay] = usePortalData(of.data, of.sample);
  useChatNews(data, lay, !of.sample && data.kind === "staff");
  const [first] = useState(() => ({ list: of.homework ?? null }));
  return (
    <Refresh.Provider value={refresh}>
      <TutorProvider data={data} viewer={of.viewer}>
        <KeptZone.Provider value={of.zone ?? null}>
          <FirstHomework.Provider value={first}>
            <Suspense>
              <Shell data={data} />
            </Suspense>
          </FirstHomework.Provider>
        </KeptZone.Provider>
      </TutorProvider>
    </Refresh.Provider>
  );
}
