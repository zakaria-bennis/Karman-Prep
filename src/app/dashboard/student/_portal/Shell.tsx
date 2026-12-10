"use client";

// The student portal (/dashboard/student, and /dev/shell with made-up students): step 2 of the portal rebuild, the menu, on the endless world (step 1, /dev/world).
// Second version (founder, 2026-11-15): frosted glass, not paper; Karman's own stickers; spring physics;
// a narrow rail of icons on desktop that opens over the page on hover (2026-12-05, useHoverRail.ts).
//   ?plan=practice|cohort|private   whose menu to show
//   ?night=0                        light mode (dark is the default for now: the founder looks at
//                                   it that way, 2026-11-16)
//   ?demo=0                         hide the demo switches (for pictures)
//   ?open=1                         hold the desktop rail open (for pictures)
//   ?face=owl&wear=Top hat,Scarf    dress the student's character (Homework.tsx)
// Signed in as a student, it shows their own data (page.tsx); signed out, the stand-ins.
import { TabSkeleton } from "./TabSkeleton";
import { useHoverRail } from "@/components/portal-kit/useHoverRail";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import PortalFlight from "@/components/portal/PortalFlight";
import { portalFontVars } from "@/components/portal/fonts";
import styles from "./shell.module.css";
import Library, { DomainPage, LevelPage, type Section } from "./Library";
import { PortalDataProvider, usePortalData, useSkills, useStudent } from "./portalData";
import type { PortalData } from "@/lib/portal/data";
import Homework from "./Homework";
import DidntLoad from "./DidntLoad";
import type { Unread as UnreadPart } from "@/lib/portal/data";

/** The tabs replaced whole when their read failed (Homework says it inside itself: its exam banner stays). */
const UNREAD_TABS: readonly UnreadPart[] = ["progress", "mistakes", "rewards"];
import { LibraryChallenge } from "./HomeworkChallenge";
import { StreakSaverAsk } from "./StreakSaverAsk";
import LibraryHero from "./LibraryHero";
import { EndlessStart, useEndlessTrail } from "./EndlessStart";
import { closeEndless } from "./endless";
import { Heading, accountEarly } from "./Heading";
import { hasCohort } from "./settingsFolders";
import type { Trail } from "./MistakeLog";
import { AccountMenu, tuckedIn } from "./More";
import { TEXT_SIZES, frostOf, setSetting, useSettings } from "./settingsStore";
import { startsDark } from "@/lib/portal/prefs";
import { speedCancel, speedEndAfterPaint, speedStart } from "@/lib/analytics/speed";
import { useSettingsEffects } from "./useSettingsEffects";
import { useMounted } from "./useMounted";
import { inView, slots, strip, waits } from "./moreBar";
import { useBarWidth, useBarLens } from "./useBar";
import type { StudentKey } from "./Progress";
import { useSkillLink, type Found } from "./skillLink";
import { STATS, type StatKey } from "./progressStats";
import { LEVELS as LEVEL_NAMES } from "./skills72";
import SkillPage, { type OpenSkill } from "./SkillPage";
import { LABEL, ON_BAR, PLANS, menuOf, type Page, type Plan } from "./plans";
import { DemoSwitches } from "./DemoSwitches";
import { useEntryAsk } from "./Entry";
import { ShellOverlays } from "./ShellOverlays";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { Me, Unread, useChatPlan } from "./shellBits";
import { Chat, MistakeLog, Progress, Rewards, Schedule, Settings, preloadTabs } from "./lazyTabs";
import { useAccountMenu, useEscapeStat, useMode, useRailNow } from "./useShellEffects";
import { useGlassTint } from "./glassStore";
import { setEquipped } from "./equipped";
import type { FaceKind } from "./characters";
import { Sticker, type StickerName } from "./stickers";

import { OPEN, POP, SLIDE, SLIDE_OVER, STILL, TURN } from "./shellMotion";
import { useStill } from "@/lib/painting/useStill";
/** Where a flick would come to rest (Apple's projection, deceleration 0.99). */

function Shell() {
  const q = useSearchParams();
  const planQ = q.get("plan");
  const still = useStill();
  /* a signed-in student: their own plan, and no demo switches */
  const real = usePortalData();
  const who = real ? real.name || real.email || "You" : "Maya Okafor";
  // a real student's character wears what they last chose, on every page
  useState(() => {
    if (!real) return;
    setEquipped({ face: real.rewards.face as FaceKind, outfit: real.rewards.outfit });
    setSetting("testDate", real.testDate);
    setSetting("name", real.name);
  });
  const [plan, setPlan] = useState<Plan>(
    /* ?plan= switches the design page only; a signed-in student always sees their own */
    real ? real.plan : planQ !== null && planQ in PLANS ? (planQ as Plan) : "practice"
  );
  const [dark, setDark] = useState(() => startsDark(q.get("night"), real?.prefs));
  /* light or dark is kept with a signed-in student's account, like every other choice */
  const chooseDark = (next: boolean) => (
    setDark(next),
    setSetting("theme", next ? "dark" : "light")
  );
  /* a taught plan's way in (Entry.tsx) follows the welcome; nothing else opens over either */
  const [entering, entered] = useEntryAsk(real?.entry ?? null);
  /* a new student's first visit (or the first after paying): the welcome, once */
  const [welcome, setWelcome] = useState(
    () => real !== null && (!real.welcomed || q.get("welcome") === "1")
  );
  // null until the screen is known: the rail is drawn meanwhile, its lens already on its row
  const railNow = useRailNow();
  const rail = railNow === true;
  const drawRail = railNow !== false;
  /* the pages that show the student's own days and times wait for the browser (useMounted.ts) */
  const mounted = useMounted();
  /* the phone's bar is a carousel (moreBar.ts): `turned` is its second set, which More brings in */
  const [turned, setTurned] = useState(false);
  /* a Practice student seated in a school class has a Homework tab for their teachers' work */
  const planMenu = menuOf(plan, real?.school ?? false);
  const away = tuckedIn(planMenu);
  /* with nothing tucked away, More would hold the profile picture alone, so the picture takes
     More's place and the bar never turns (founder, 2026-11-18) */
  const bar: readonly Page[] =
    away.length > 0 ? planMenu.bar : planMenu.bar.map((p) => (p === "more" ? "account" : p));
  const items: readonly Page[] = drawRail ? planMenu.rail : away.length ? strip(bar, away) : bar;
  const seen: readonly Page[] = drawRail ? items : away.length ? inView(bar, away, turned) : bar;
  /* ?page= opens a tab this plan has (the quiz screens send a student back with it) */
  const [page, setPage] = useState<Page>(() => {
    // Settings is the Account page (older links say ?page=settings)
    const asked = (q.get("page") === "settings" ? "account" : q.get("page")) as Page | null;
    // a Practice-menu student's tutor homework opens from its link (?page=homework)
    const has: readonly Page[] = [
      ...planMenu.rail,
      "account",
      ...(real?.homework ? (["homework"] as const) : []),
    ];
    return asked && has.includes(asked) ? asked : planMenu.home;
  });
  const [skill, setSkill] = useState<OpenSkill | null>(null);
  const [section, setSection] = useState<Section | null>(null);
  /* the student's settings: text size and the glass follow them */
  const kept = useSettings();
  const skills = useSkills();
  useSettingsEffects(kept);
  useGlassTint(kept.glass, real?.rewards.passes);
  const inSkill = page === "library" && skill !== null;
  const [domain, setDomain] = useState<string | null>(null);
  const [student, setStudent] = useState<StudentKey>("weeks9");
  const realOrStandIn = useStudent(student);
  /* the number whose own page is open in Progress, if any */
  const [stat, setStat] = useState<StatKey | null>(null);
  /* what is open inside the Mistake Log on a phone: it names the page and the way back */
  const [trail, setTrail] = useState<Trail | null>(null);
  // until Settings names its open folder, the heading names it from the address (Heading.tsx)
  const early = page === "account" && railNow !== false && !trail;
  const named = early ? accountEarly(q.get("folder"), plan, hasCohort(real, plan)) : null;
  const shownTrail = trail ?? named?.trail ?? null;
  const inLib = inSkill ? skill.name : page === "library" && section ? (domain ?? section) : null;
  const endless = useEndlessTrail(setTrail);
  /* an open endless run or time trial belongs to the page it was opened on: leaving that page, or
     picking the other section, closes it (founder, 2026-11-23: Math opened the Reading and Writing
     time trial left open earlier, with no way out) */
  useEffect(() => closeEndless(), [page, section]);
  /* where the phone's five are taken, the Mistake Log can also be opened from Progress, and then it
     goes back there */
  const [viaProgress, setViaProgress] = useState(false);
  const tucked = !rail && viaProgress && page === "mistakes";
  const inStat = page === "progress" && stat !== null;
  const extraTime = kept.extraTime;
  /* demo only: the exam's banner as it is once open, and the challenge's banner asked for again */
  const [examOpen, setExamOpen] = useState(false);
  useChatPlan(plan, real !== null);
  const [intro, setIntro] = useState(0);
  const [free, setFree] = useState(false);
  /* which way the next page slides: 1 going deeper, -1 coming back */
  const dir = useRef(1);
  useEscapeStat(inStat, dir, () => setStat(null));
  // `domain` holds a domain's name or, from the key beside the ring, a level's name
  const openDomain = section && domain ? skills[section].find((d) => d.name === domain) : undefined;
  const openLevel =
    section && domain && !openDomain
      ? LEVEL_NAMES.indexOf(domain as (typeof LEVEL_NAMES)[number])
      : -1;
  /* the tab pressed while its page is still loading (go): the bar shows it at once, and the page
     follows when it is ready */
  const [aim, setAim] = useState<Page | null>(null);
  const want = aim ?? page;
  /* the lit item: the page, when its picture is in view; if not, where it was opened from */
  const lit: Page = seen.includes(want)
    ? want
    : tucked && seen.includes("progress")
      ? "progress"
      : drawRail
        ? want
        : "more";
  const at = Math.max(0, items.indexOf(lit));
  /* a skill named on Progress or in the Mistake Log opens on its own page in the Library */
  const openSkill = (found: Found) => {
    dir.current = 1;
    setPage("library");
    setSection(found.section);
    setDomain(found.domain);
    // the student's own level, not the stand-in the found skill may carry
    const mine = skills[found.section]
      .flatMap((d) => d.skills)
      .find((k) => k.name === found.skill.name);
    setSkill({ ...(mine ?? found.skill), domain: found.domain });
    setStat(null);
    window.scrollTo({ top: 0 });
  };
  const [world] = useState(() => ({}));
  useSkillLink(q.get("skill"), openSkill);

  useMode(dark, q.get("night") === null);

  /* ---- the lens: the lit piece of glass under the current item. It is moved by a spring, so a new
     press, or a finger that grabs it, redirects it from wherever it is. ---- */
  const list = useRef<HTMLUListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const w = useMotionValue(64);
  const left = useTransform([x, w], ([c, width]: number[]) => c - width / 2);
  const [menu, setMenu] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [hoverY, setHoverY] = useState(0);
  const placed = useRef(false);
  /* the bar's width, and from it where every picture of the strip sits (moreBar.ts) */
  const barW = useBarWidth(list, drawRail);
  const first = planMenu.bar.length;
  const second = away.length > 0 ? away.length + 2 : 1;
  const places = useMemo(() => slots(first, second, barW, turned), [first, second, barW, turned]);
  const delays = useMemo(() => waits(first, second, turned), [first, second, turned]);
  /* the strip moves on its spring only when More turned it; a new width just places it */
  const [turnedAt, setTurnedAt] = useState(-1);
  const turning = !still && turnedAt === barW;
  const turn = () => {
    setTurnedAt(barW);
    setTurned(!turned);
  };
  const spot = useCallback(
    (i: number) => {
      if (!rail) {
        const s = places[i] ?? { x: 0, w: 64 };
        return { x: s.x + s.w / 2, y: 0, w: s.w };
      }
      const li = list.current?.querySelectorAll<HTMLLIElement>("li[data-item]")[i];
      if (!li) return { x: 0, y: 0, w: 64 };
      return { x: 0, y: li.offsetTop, w: li.offsetWidth };
    },
    [rail, places]
  );
  /* what the lens last saw, so it knows a turn of the bar from a new page or a new width */
  const was = useRef({ turned, barW });
  const send = useCallback(
    (i: number, velocity = 0) => {
      const to = spot(i);
      const swung = was.current.turned !== turned;
      if (was.current.barW !== barW) placed.current = false;
      was.current = { turned, barW };
      const how =
        still || !placed.current
          ? STILL
          : swung
            ? { ...TURN, delay: 0.03 }
            : { ...SLIDE, velocity };
      animate(x, to.x, how);
      animate(y, to.y, how);
      animate(w, to.w, how);
      placed.current = true;
    },
    [spot, still, x, y, w, turned, barW]
  );
  useLayoutEffect(() => {
    if (railNow !== null) send(at); // never slid from the rail's place to the bar's
  }, [at, send, items, railNow]);
  useEffect(() => {
    const again = () => {
      placed.current = false;
      send(at);
    };
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [at, send]);

  const nearest = (px: number) => {
    const mid = (i: number) => places[i].x + places[i].w / 2;
    let best = items.indexOf(seen[0]);
    seen.forEach((item) => {
      const i = items.indexOf(item);
      if (Math.abs(mid(i) - px) < Math.abs(mid(best) - px)) best = i;
    });
    return best;
  };
  // speed: a menu tab is on screen once the browser has painted it
  useEffect(() => speedEndAfterPaint("tab_switch"), [page]);
  useEffect(preloadTabs, []);
  const go = (item: Page) => {
    if (item !== page) speedStart("tab_switch");
    else speedCancel("tab_switch"); // back to the tab shown before the other arrived
    // a transition: the tab on screen stays until the next one's code has loaded. Without it the
    // first open of a tab suspended into the Suspense around the whole Shell, and React hid the
    // portal (display: none) for about 300 ms: the gray flash on a phone (founder, 2026-12-04).
    // The bar answers the tap at once: the lens, the current mark and the larger icon all go to the
    // pressed item (aim) while the page loads, and a resize meanwhile keeps them there.
    // a press on the page already shown clears an aim still left from a tap a moment before
    setAim(item === page ? null : item);
    startTransition(() => {
      setAim(null);
      setPage(item);
      setViaProgress(false);
      setSkill(null);
      setSection(null);
      setDomain(null);
      setStat(null);
    });
  };
  /* on the phone's bar the lens can be dragged: it follows the finger, and when let go it is thrown
     to the item its speed was carrying it to (useBar.ts) */
  const lens = { items, at, nearest, send, turn, go };
  const { down, move, up, cancel } = useBarLens(x, railNow === false, lens);
  const railY = railNow === null ? `calc(${at} * (var(--cell) + 4px))` : y;

  const choosePlan = (next: Plan) => {
    // as go does: plan, bar and page change together once the plan's home has loaded
    startTransition(() => {
      setPlan(next);
      setTurned(false);
      setPage(menuOf(next, real?.school ?? false).home);
    });
  };

  /* the desktop rail: closed to its icons, open over the page on hover; the account menu keeps it open */
  const hoverRail = useHoverRail(rail, menu);

  useAccountMenu(menu, () => setMenu(false));

  // a tab whose read failed says so instead of drawing its empty state (DidntLoad.tsx)
  const area = UNREAD_TABS.find((t) => t === page);
  const unread = !!area && !!real?.unread?.includes(area);
  return (
    <div
      className={`kp-shell ${portalFontVars} ${styles.shell}`}
      data-mode={dark ? "dark" : "light"}
      style={
        { "--frost-k": frostOf(kept.clear), "--text-k": TEXT_SIZES[kept.textStep] } as CSSProperties
      }
    >
      <PortalFlight world={world} />

      <motion.nav
        className={styles.nav}
        aria-label="Portal"
        {...hoverRail.navProps}
        transition={still ? STILL : OPEN}
        onPointerLeave={() => {
          hoverRail.navProps.onPointerLeave();
          setHover(null);
        }}
      >
        <ul
          ref={list}
          className={styles.items}
          data-places=""
          data-placed={rail || (railNow === false && barW > 0) || undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
        >
          {/* a faint piece of glass that follows the pointer from row to row (desktop only) */}
          <motion.li
            className={styles.under}
            aria-hidden="true"
            initial={false}
            animate={{ y: hoverY, opacity: rail && hover !== null && hover !== at ? 1 : 0 }}
            transition={still ? STILL : SLIDE}
          />
          <motion.li
            className={styles.lens}
            // a page the menu has no picture for (Account, on the desktop) lights nothing
            data-off={!items.includes(lit) || undefined}
            style={drawRail ? { x: 0, y: railY, width: "100%" } : { x: left, y: 0, width: w }}
            aria-hidden="true"
          />
          {items.map((item, i) => {
            const out = !seen.includes(item);
            const pressed = item === "more" && !drawRail ? turned : undefined;
            return (
              <motion.li
                key={drawRail ? item : `bar ${item}`}
                data-item
                data-mid={(!drawRail && !turned && i === 2) || undefined}
                data-out={out || undefined}
                aria-hidden={out || undefined}
                initial={false}
                animate={
                  drawRail
                    ? undefined
                    : { x: places[i].x, width: places[i].w, opacity: out ? 0 : 1 }
                }
                transition={turning ? { ...TURN, delay: delays[i] } : STILL}
              >
                <motion.button
                  type="button"
                  className={styles.item}
                  aria-current={item === lit && item !== "more" ? "page" : undefined}
                  aria-label={LABEL[item]}
                  aria-expanded={pressed}
                  tabIndex={out ? -1 : undefined}
                  whileTap={{ scale: still ? 1 : 0.92 }}
                  transition={POP}
                  onClick={() => (item === "more" ? turn() : go(item))}
                  onPointerEnter={(e) => {
                    setHover(i);
                    setHoverY(e.currentTarget.parentElement?.offsetTop ?? 0);
                  }}
                >
                  <motion.span
                    className={styles.art}
                    animate={{ scale: item === want ? 1.12 : 1 }}
                    transition={still ? STILL : POP}
                  >
                    {item === "account" ? (
                      <span className={styles.mine}>
                        <Me />
                      </span>
                    ) : (
                      <Sticker name={item} />
                    )}
                    {(item === "chat" || (item === "more" && !turned && away.includes("chat"))) && (
                      <Unread />
                    )}
                  </motion.span>
                  <span className={styles.word} data-word>
                    {drawRail ? LABEL[item] : (ON_BAR[item as StickerName] ?? LABEL[item])}
                  </span>
                </motion.button>
              </motion.li>
            );
          })}
        </ul>
        <button
          type="button"
          className={styles.who}
          data-account
          aria-label={`${who}, account`}
          aria-haspopup="menu"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <span className={styles.face} aria-hidden="true">
            <b>
              <Me />
            </b>
          </span>
          <span className={styles.word}>
            {who}
            <small>{real ? PLAN_NAMES[real.planId] : PLANS[plan].name}</small>
          </span>
        </button>
      </motion.nav>

      <AccountMenu
        open={menu && rail}
        still={still}
        dark={dark}
        onDark={chooseDark}
        onSettings={() => (go("account"), setMenu(false))}
        onClose={() => setMenu(false)}
      />

      <main className={styles.main}>
        <div className={styles.crumbs}>
          {page === "library" && (inSkill || section) && !endless && (
            <button
              type="button"
              className={styles.back}
              onClick={() => {
                dir.current = -1;
                if (inSkill) setSkill(null);
                else if (domain) setDomain(null);
                else setSection(null);
              }}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M14.500 6.500L9 12l5.500 5.500" />
              </svg>
              {inSkill ? skill.domain : domain ? section : "Library"}
            </button>
          )}
          {inStat || shownTrail || tucked ? (
            <Heading
              back={{
                from: shownTrail?.back ?? "Progress",
                onBack: () => {
                  dir.current = -1;
                  if (shownTrail) shownTrail.go();
                  else if (tucked) go("progress");
                  else setStat(null);
                },
              }}
              name={shownTrail?.name ?? (inStat ? STATS[stat].name : LABEL[page])}
              nameKey={shownTrail?.name ?? (inStat ? stat : page)}
            />
          ) : (
            !(page === "library" && !section) && (
              <Heading
                back={null}
                name={inLib ?? LABEL[page]}
                nameKey={inLib ?? page}
                long={page === "library" && (inSkill || section !== null)}
                desk={named?.desk}
              />
            )
          )}
          {/* where the phone's five are taken, the Mistake Log is a press away from Progress */}
          {page === "progress" && !stat && !items.includes("mistakes") && (
            <button
              type="button"
              className={`${styles.back} ${styles.forth}`}
              onClick={() => {
                dir.current = 1;
                startTransition(() => {
                  setPage("mistakes");
                  setViaProgress(true);
                });
                window.scrollTo({ top: 0 });
              }}
            >
              {LABEL.mistakes}
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
              </svg>
            </button>
          )}
        </div>
        {!welcome && !entering && <StreakSaverAsk />}
        {page === "library" && !section && <LibraryHero onPick={setSection} />}
        {planMenu.home === "library" && page === "library" && !section && !welcome && !entering && (
          <LibraryChallenge intro={intro} />
        )}
        {/* opening a skill slides its page in from the right, over the Library; going back slides it away */}
        {page === "library" && section && (
          <AnimatePresence mode="wait" initial={false} custom={dir.current}>
            <motion.div
              key={endless ? "endless" : skill ? `skill ${skill.name}` : (domain ?? section)}
              custom={dir.current}
              variants={SLIDE_OVER}
              initial={still ? false : "from"}
              animate="here"
              exit={still ? undefined : "gone"}
            >
              {endless ? (
                <EndlessStart run={endless} />
              ) : skill ? (
                <SkillPage skill={skill} />
              ) : section && openLevel >= 0 ? (
                <LevelPage
                  section={section}
                  level={openLevel}
                  onOpen={(next) => {
                    dir.current = 1;
                    setSkill(next);
                    window.scrollTo({ top: 0 });
                  }}
                />
              ) : openDomain ? (
                <DomainPage
                  domain={openDomain}
                  onOpen={(next) => {
                    dir.current = 1;
                    setSkill(next);
                    window.scrollTo({ top: 0 });
                  }}
                />
              ) : (
                <Library
                  rail={rail}
                  section={section}
                  taught={plan !== "practice"}
                  pro={real ? real.planId === "pro" : plan === "practice" && !free}
                  onDomain={(name) => {
                    dir.current = 1;
                    setDomain(name);
                    window.scrollTo({ top: 0 });
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
        {/* the tabs that load on their own (lazyTabs.tsx) suspend here, never the whole portal; while
            their code loads, and until the browser has started the page, the tab's own panels stand
            where it will be (TabSkeleton), so nothing jumps when it arrives */}
        <Suspense fallback={<TabSkeleton tab={page} />}>
          {unread && <DidntLoad />}
          {!unread &&
            !mounted &&
            ["progress", "chat", "homework", "mistakes"].includes(page) &&
            !welcome && <TabSkeleton tab={page} />}
          {/* Progress: choosing a number slides its own page in, the same way a skill does */}
          {page === "progress" && mounted && !unread && (
            <AnimatePresence mode="wait" initial={false} custom={dir.current}>
              <motion.div
                key={stat ?? "progress"}
                custom={dir.current}
                variants={SLIDE_OVER}
                initial={still ? false : "from"}
                animate="here"
                exit={still ? undefined : "gone"}
              >
                <Progress
                  rail={rail}
                  student={student}
                  stat={stat}
                  onStat={(next) => {
                    dir.current = 1;
                    setStat(next);
                    window.scrollTo({ top: 0 });
                  }}
                  extraTime={extraTime}
                  free={real ? real.planId === "free" : free && plan === "practice"}
                  onSkill={openSkill}
                />
              </motion.div>
            </AnimatePresence>
          )}
          {page === "chat" && plan !== "practice" && mounted && (
            <Chat key={plan} rail={rail} alone={plan === "private"} onTrail={setTrail} />
          )}
          {page === "homework" && !welcome && !entering && mounted && (
            <Homework examOpen={examOpen} intro={intro} onTrail={setTrail} />
          )}
          {page === "schedule" && plan === "private" && <Schedule onGo={go} />}
          {page === "rewards" && !unread && <Rewards rail={railNow} onTrail={setTrail} />}
          {page === "account" && (
            <Settings
              rail={railNow}
              folder={q.get("folder")}
              plan={plan}
              dark={dark}
              onDark={chooseDark}
              onGo={go}
              onTrail={setTrail}
            />
          )}
          {page === "mistakes" && mounted && !unread && (
            <MistakeLog
              key={student}
              rail={rail}
              student={realOrStandIn}
              flags={plan !== "practice"}
              onSkill={openSkill}
              onTrail={setTrail}
            />
          )}
        </Suspense>
      </main>

      <ShellOverlays
        welcome={welcome}
        paid={q.get("welcome") === "1" && real !== null && real.planId !== "free"}
        entering={entering}
        onEntered={entered}
        onWelcomed={() => {
          setWelcome(false);
          const url = new URL(window.location.href);
          url.searchParams.delete("welcome");
          window.history.replaceState(null, "", url);
        }}
      />

      {!real && q.get("demo") !== "0" && (
        <DemoSwitches
          plan={plan}
          onPlan={choosePlan}
          page={page}
          student={student}
          onStudent={setStudent}
          free={free}
          onFree={setFree}
          examOpen={examOpen}
          onExamOpen={setExamOpen}
          onIntro={() => setIntro(intro + 1)}
        />
      )}
    </div>
  );
}

/** The portal, given the signed-in student's data (null shows the stand-ins). */
export default function Portal({ data }: { data: PortalData | null }) {
  return (
    <PortalDataProvider data={data}>
      <Suspense>
        <Shell />
      </Suspense>
    </PortalDataProvider>
  );
}
