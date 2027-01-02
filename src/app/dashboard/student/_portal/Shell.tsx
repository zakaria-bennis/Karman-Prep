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
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import styles from "./shell.module.css";
import type { Section } from "./Library";
import { ShellPage } from "./ShellPage";
import { useFollowPractice } from "./classPractice";
import { PortalDataProvider, usePortalData, useSkills } from "./portalData";
import type { PortalData } from "@/lib/portal/data";
import type { Unread as UnreadPart } from "@/lib/portal/data";

/** The tabs replaced whole when their read failed (Homework says it inside itself: its exam banner stays). */
const UNREAD_TABS: readonly UnreadPart[] = ["progress", "mistakes", "rewards", "schedule"];
import { openHere, useBackSteps, type Open } from "./backSteps";
import { followStudy, useStudyTrail } from "./study";
import { tabHome } from "./tabHome";
import { useAskedTask } from "./nextTask";
import { accountEarly } from "./Heading";
import { hasCohort, hasGuarantee } from "./settingsFolders";
import type { Trail } from "./MistakeLog";
import { AccountMenu, tuckedIn } from "./More";
import { TEXT_SIZES, frostOf, setSetting, useSettings } from "./settingsStore";
import { startsDark } from "@/lib/portal/prefs";
import { actionTourDone } from "@/lib/portal/tour-actions";
import { showTab } from "@/lib/analytics/client";
import { speedCancel, speedEndAfterPaint, speedStart } from "@/lib/analytics/speed";
import { useSettingsEffects } from "./useSettingsEffects";
import { StudentNav, navForm } from "./StudentNav";
import type { StudentKey } from "./Progress";
import { withLevel, type Found } from "./skillLink";
import { pageAsked } from "./pageAsked";
import { settled } from "./folders/left-open";
import { LIBRARY, addressOf, placeIn } from "./libraryPlace";
import { PLACE_KEYS } from "./libraryPlaceKeys";
import { STATS, type StatKey } from "./progressStats";
import { STANDINGS } from "@/lib/play/mastery";
import type { OpenSkill } from "./SkillPage";
import { PLANS, menuOf, type Page, type Plan } from "./plans";
import { DemoSwitches } from "./DemoSwitches";
import { bringAhead } from "./bringAhead";
import { useEntryAsk } from "./entryAsk";
import { useCameForClass, useQuizUp } from "./play/quizUp";
import { schoolWaits } from "./homeworkStart";
import { ShellOverlays } from "./ShellOverlays";
import StartGuide from "./start/StartGuide";
import Tour from "./tour/Tour";
import { startFirstVisit, tourKept, useFirstVisit } from "./tour/tourStore";
import TrialBar from "./trial/TrialBar";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { useChatPlan } from "./shellBits";
import { preloadTabs } from "./lazyTabs";
import {
  useAccountMenu,
  useEscapeStat,
  useMode,
  useRailNow,
  useStepsTaken,
} from "./useShellEffects";
import { useGlassTint } from "./glassStore";
import { setEquipped } from "./equipped";
import { watchStrain } from "@/lib/flight/strain";
import { useNewDay } from "./useNewDay";
import { useSureMove } from "./useSureMove";
import { MoreBack } from "./MoreBack";
import { MARK } from "./play/backCloses";
import type { FaceKind } from "./characters";
import { useKeepFocus } from "./keepFocus";
import type { StudentClaim } from "@/lib/parent/invites";

import { useStill } from "@/lib/painting/useStill";
/** Where a flick would come to rest (Apple's projection, deceleration 0.99). */

/** The number a step of Progress names, if any. */
const statOf = ([key]: Open): StatKey | null => (key && key in STATS ? (key as StatKey) : null);

const keepToured = () => void actionTourDone().catch(() => {});

function Shell({ viewingAs, claims }: { viewingAs: boolean; claims: StudentClaim[] }) {
  const q = useSearchParams();
  const planQ = q.get("plan");
  const guided = q.get("start") === "guide";
  const still = useStill();
  /* a signed-in student: their own plan, and no demo switches */
  const real = usePortalData();
  useNewDay(real?.today.shared, real?.today.own);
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
  const chooseDark = useCallback((next: boolean) => {
    setDark(next);
    setSetting("theme", next ? "dark" : "light");
  }, []);
  /* a taught plan's way in (Entry.tsx) follows the welcome; nothing else opens over either */
  const [entering, entered] = useEntryAsk(real?.entry ?? null);
  const joining = q.get("class") !== null;
  /* a new student's first visit (or the first after paying): the welcome, once */
  const [welcome, setWelcome] = useState(
    // a student joining a class with its link does that first; the welcome comes with the plan it gives
    () => real !== null && !joining && (!real.welcomed || q.get("welcome") === "1")
  );
  // null until the screen is known: both menus are drawn meanwhile and CSS shows one (StudentNav.tsx)
  const railNow = useRailNow();
  const rail = railNow === true;
  const drawRail = railNow !== false;
  /* the phone's bar is a carousel (moreBar.ts): `turned` is its second set, which More brings in */
  const [turned, setTurned] = useState(false);
  /* a student in a school class, on a tutor's roster or on an outside tutor's code has a Homework tab for the
     work set for them, and one placed in a class has the class's menu */
  /* Pro and Free land on their study plan; ?today=1 shows it on the design page */
  const planned = real ? Boolean(real.homework?.plan) : q.get("today") === "1";
  const menuFor = (p: Plan) =>
    menuOf(
      p,
      real?.givenWork,
      planned,
      real?.inClass,
      real?.refundedChat === "open",
      real?.outsideTutor
    );
  const planMenu = menuFor(plan);
  const away = tuckedIn(planMenu);
  /* ?page= opens a tab this plan has (the quiz screens send a student back with it) */
  const pageFrom = (raw: string | null, skillId: string | null) =>
    pageAsked(raw, skillId, planMenu, real);
  const skills = useSkills();
  const asked = q.get("page");
  const askedSkill = q.get("skill");
  const [page, setPage] = useState<Page>(() => pageFrom(asked, askedSkill));
  /* the address may name a place in the Library, one skill (?skill=) among them: that is what is drawn first, by the
     server too (libraryPlace.ts) */
  const [linked] = useState(() => (page === "library" ? placeIn(q, skills) : LIBRARY));
  const [opened, setSkill] = useState<OpenSkill | null>(linked.skill);
  const [section, setSection] = useState<Section | null>(linked.section);
  // read from the student's skills on every load: a set raises its level while its page is open
  const skill = useMemo(
    () =>
      opened && section
        ? withLevel({ section, domain: opened.domain, skill: opened }, skills)
        : opened,
    [opened, section, skills]
  );
  const [folders, setFolders] = useState(linked.folders);
  /* the student's settings: text size and the glass follow them */
  const kept = useSettings();
  useSettingsEffects(kept);
  useGlassTint(kept.glass, real?.rewards.passes);
  const inSkill = page === "library" && skill !== null;
  const [domain, setDomain] = useState<string | null>(linked.domain);
  const [student, setStudent] = useState<StudentKey>("weeks9");
  /* the number whose own page is open in Progress, if any */
  const [stat, setStat] = useState<StatKey | null>(null);
  /* what is open inside the Mistake Log on a phone: it names the page and the way back */
  const [trail, setTrail] = useState<Trail | null>(null);
  // until Settings names its open folder, the heading names it from the address (Heading.tsx)
  const early = page === "account" && railNow !== false && !trail;
  const folder = q.get("folder");
  const cohort = hasCohort(real, plan);
  const guarantee = hasGuarantee(real, plan);
  const named = useMemo(
    () => (early ? accountEarly(folder, plan, cohort, guarantee) : null),
    [early, folder, plan, cohort, guarantee]
  );
  const shownTrail = trail ?? named?.trail ?? null;
  const inLib = inSkill
    ? skill.name
    : page === "library" && section
      ? folders
        ? `${section} skills`
        : (domain ?? section)
      : null;
  const study = useStudyTrail(setTrail);
  /* where the phone's five are taken, the Mistake Log can also be opened from Progress, and then it
     goes back there */
  const [viaProgress, setViaProgress] = useState(false);
  const tucked = !rail && viaProgress && page === "mistakes";
  const inStat = page === "progress" && stat !== null;
  const extraTime = kept.extraTime;
  /* demo only: the exam's banner as it is once open, and the challenge's banner asked for again */
  const [examOpen, setExamOpen] = useState(false);
  useChatPlan(plan, real !== null, planMenu.rail.includes("chat"), page);
  const [free, setFree] = useState(false);
  /* which way the next page slides: 1 going deeper, -1 coming back */
  const dir = useRef(1);
  useEscapeStat(inStat, dir, () => setStat(null));
  // `domain` holds a domain's name or, from the key beside the ring, where a skill stands
  const openDomain = section && domain ? skills[section].find((d) => d.name === domain) : undefined;
  const openLevel =
    section && domain && !openDomain ? STANDINGS.find((name) => name === domain) : undefined;
  /* the tab pressed while its page is still loading (go): the bar shows it at once, and the page
     follows when it is ready */
  const [aim, setAim] = useState<Page | null>(null);
  const want = aim ?? page;
  /* the menu's items as the scripts draw them: the rail's, also while the screen is not known */
  const { items } = navForm(drawRail ? "rail" : "bar", planMenu, away, turned, want, tucked);
  /* a skill named on Progress or in the Mistake Log opens on its own page in the Library */
  const openSkill = useCallback(
    (found: Found) => {
      settled(); // the skill left open earlier is not the one to come back to
      dir.current = 1;
      setPage("library");
      setSection(found.section);
      setFolders(false);
      setDomain(found.domain);
      setSkill(withLevel(found, skills));
      setStat(null);
      window.scrollTo({ top: 0 });
    },
    [skills, setPage, setSection, setFolders, setDomain, setSkill, setStat]
  );

  // kept in this browser only for the student's own look: never for ?night=, nor while an admin views
  // as the student (the admin's own portal and the website keep the admin's choice)
  useMode(dark, q.get("night") === null && !viewingAs);

  const [menu, setMenu] = useState(false);
  // speed: a menu tab is on screen once the browser has painted it
  useEffect(() => speedEndAfterPaint("tab_switch"), [page]);
  useEffect(() => showTab(page), [page]);
  useEffect(preloadTabs, []);
  useEffect(bringAhead, []);
  useEffect(watchStrain, []);
  const move = useSureMove();
  const go = useCallback(
    (item: Page) => {
      if (item !== page) speedStart("tab_switch");
      else speedCancel("tab_switch"); // back to the tab shown before the other arrived
      // a transition: the tab on screen stays until the next one's code has loaded. Without it the
      // first open of a tab suspended into the Suspense around the whole Shell, and React hid the
      // portal (display: none) for about 300 ms: the gray flash on a phone (founder, 2026-12-04).
      // The bar answers the tap at once: the lens, the current mark and the larger icon all go to the
      // pressed item (aim) while the page loads, and a resize meanwhile keeps them there.
      // a press on the page already shown clears an aim still left from a tap a moment before
      setAim(item === page ? null : item);
      tabHome(item);
      settled();
      move(() => {
        setAim(null);
        setPage(item);
        setViaProgress(false);
        setSkill(null);
        setSection(null);
        setFolders(false);
        setDomain(null);
        setStat(null);
      });
    },
    [
      page,
      move,
      setAim,
      setPage,
      setViaProgress,
      setSkill,
      setSection,
      setFolders,
      setDomain,
      setStat,
    ]
  );

  /* an ending somewhere in the portal leads on to a task of the day: the home page opens and starts it */
  const task = useAskedTask();
  useEffect(() => {
    if (task) go(real?.homework ? "homework" : planMenu.home);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task]);

  /* Back and forward (founder, 2026-12-20): each tab the student moves to is a step in the browser's
     history (?page=), so Back returns to the tab before, and leaves the portal only from the first.
     A page change from inside a page (Progress opening the Mistake Log) is a step too, and so is each
     place in the Library (founder, 2026-12-27; libraryPlace.ts). */
  const here = `page=${page}${page === "library" ? `&${addressOf({ section, folders, domain, skill })}` : ""}`;
  const said = (url: URL) => {
    const at = pageFrom(url.searchParams.get("page"), url.searchParams.get("skill"));
    const place = at === "library" ? placeIn(url.searchParams, skills) : LIBRARY;
    return { at, place, is: `page=${at}${at === "library" ? `&${addressOf(place)}` : ""}` };
  };
  const firstPage = useRef(true);
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    const url = new URL(window.location.href);
    const was = said(url);
    if (was.is === here) return; // came here by Back or forward
    // the Library's own way back to the place it was opened from is the browser's Back: it adds no step
    if (page === "library" && was.at === "library" && window.history.state?.kpFrom === here)
      return window.history.back();
    // what belonged to the page left behind stays behind
    for (const k of ["page", "folder", "said", "welcome", ...PLACE_KEYS])
      url.searchParams.delete(k);
    for (const [k, v] of new URLSearchParams(here)) url.searchParams.set(k, v);
    // opened from the phone's More, whose own step is under it: that step becomes the page's
    const over = window.history.state?.[MARK] ? "replaceState" : "pushState";
    window.history[over]({ kpFrom: was.is }, "", url);
    // a page opens at its top, whatever was scrolled before it. After the step: Back still finds the place that was left
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the place changes, and only then
  }, [here]);
  /* the flashcards or Word Line belong to the page it was opened on: a move to any other place closes it (founder,
     2026-11-23: Math opened the Reading and Writing time trial left open earlier, with no way out). It runs after the
     move is written in the history above */
  useEffect(followStudy, [here]);
  const root = useRef<HTMLDivElement>(null);
  useKeepFocus(root, `${here} ${trail?.name ?? ""}`);
  /* a number's own page in Progress is a step too, at the same address */
  useBackSteps({
    owner: "progress",
    on: page === "progress",
    open: inStat ? [stat] : [],
    show: (open) => {
      dir.current = open.length ? 1 : -1;
      setStat(statOf(open));
    },
  });
  const address = [asked, ...PLACE_KEYS.map((k) => q.get(k))].join(" ");
  const steps = useStepsTaken();
  useEffect(() => {
    // read from the window: the router's copy of the address can be one step behind
    const { at, place, is } = said(new URL(window.location.href));
    if (is === here) return;
    // Back, forward or a link moved the address: show its tab, as a press on it would, and its place in the Library
    const deeper = is.startsWith(here) || (at === "library" && place.skill !== null);
    dir.current = deeper ? 1 : -1;
    move(() => {
      setPage(at);
      setViaProgress(false);
      setSkill(place.skill);
      setSection(place.section);
      setFolders(place.folders);
      setDomain(place.domain);
      setStat(at === "progress" ? statOf(openHere("progress")) : null);
    });
    if (deeper) window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follows the address only
  }, [address, steps]);

  const choosePlan = (next: Plan) => {
    // as go does: plan, bar and page change together once the plan's home has loaded
    move(() => {
      setPlan(next);
      setTurned(false);
      setPage(menuFor(next).home);
    });
  };

  useAccountMenu(menu, () => setMenu(false));

  // a tab whose read failed says so instead of drawing its empty state (DidntLoad.tsx)
  const area = UNREAD_TABS.find((t) => t === page);
  const unread = !!area && !!real?.unread?.includes(area);
  /* The page under the menu (ShellPage.tsx) is memoised: give it only values and functions that stay
     the same while the menu alone changes. */
  const mistakesOnMenu = items.includes("mistakes");
  const homeIsLibrary = planMenu.home === "library";
  /* the first-run tour is this student's: the day's challenge waits for it (tour/tourStore.ts) */
  const tours = real !== null && !viewingAs && !guided;
  const firstVisit = useFirstVisit();
  const toured = real?.prefs.tourDone === true;
  const taught = welcome && !!real?.entry && !real.entry.done;
  // before anything opens by itself: what the account remembers, and whether this is the first visit
  useLayoutEffect(() => {
    if (!tours) return;
    if (taught) startFirstVisit();
    if (tourKept(toured)) keepToured();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as the page opened
  }, [tours]);
  const quiz = useQuizUp();
  const forClass = useCameForClass();
  /* a school teacher started a practice: its skill's page comes up (classPractice.ts) */
  useFollowPractice(
    real?.inSchool === true && !viewingAs,
    (welcome || entering) && !forClass,
    openSkill
  );
  const pageArea = (
    <ShellPage
      page={page}
      setPage={setPage}
      setViaProgress={setViaProgress}
      skill={skill}
      setSkill={setSkill}
      section={section}
      setSection={setSection}
      folders={folders}
      setFolders={setFolders}
      domain={domain}
      setDomain={setDomain}
      openDomain={openDomain}
      openLevel={openLevel}
      study={study}
      stat={stat}
      setStat={setStat}
      shownTrail={shownTrail}
      setTrail={setTrail}
      tucked={tucked}
      inLib={inLib}
      desk={named?.desk}
      mistakesOnMenu={mistakesOnMenu}
      menu={planMenu}
      homeIsLibrary={homeIsLibrary}
      guided={guided && (real ? real.planId === "free" : free)}
      welcome={welcome}
      entering={entering}
      tours={tours}
      examOpen={examOpen}
      extraTime={extraTime}
      free={free}
      plan={plan}
      student={student}
      folder={folder}
      dark={dark}
      unread={unread}
      onDark={chooseDark}
      go={go}
      openSkill={openSkill}
      dir={dir}
    />
  );
  return (
    <div
      ref={root}
      className={`kp-shell ${portalFontVars} ${styles.shell}`}
      data-mode={dark ? "dark" : "light"}
      style={
        { "--frost-k": frostOf(kept.clear), "--text-k": TEXT_SIZES[kept.textStep] } as CSSProperties
      }
    >
      <EarlyTaps />
      <PortalPlace />

      <StudentNav
        railNow={railNow}
        menu={planMenu}
        away={away}
        turned={turned}
        setTurned={setTurned}
        want={want}
        tucked={tucked}
        still={still}
        go={go}
        open={menu}
        setOpen={setMenu}
        who={who}
        planName={real ? PLAN_NAMES[real.planId] : PLANS[plan].name}
      />

      {railNow === false && <MoreBack turned={turned} page={page} away={away} onTurn={setTurned} />}

      <AccountMenu
        open={menu && rail}
        still={still}
        dark={dark}
        onDark={chooseDark}
        onSettings={() => (go("account"), setMenu(false))}
        onClose={() => setMenu(false)}
      />

      {pageArea}

      <ShellOverlays
        welcome={welcome}
        paid={q.get("welcome") === "1" && real !== null && real.planId !== "free"}
        entering={entering}
        still={still}
        onEntered={entered}
        claims={claims}
        onWelcomed={() => {
          setWelcome(false);
          const url = new URL(window.location.href);
          url.searchParams.delete("welcome");
          window.history.replaceState(null, "", url);
        }}
      />

      {/* a student in a school's class is sold nothing; their own payment, or their own seat, they still hear of */}
      {(real
        ? real.planId === "free" &&
          !viewingAs &&
          (!real.inSchool || real.proOverdue === true || !!real.cohortOpens)
        : free) &&
        !welcome &&
        !joining && (
          <TrialBar
            sells={!real?.inSchool}
            cohortOpens={real?.cohortOpens}
            hadPlan={real?.hadPlan}
            overdue={real?.proOverdue}
          />
        )}

      {/* two first runs to compare (founder, 2026-12-20): ?start=guide is the guided start, else the tour */}
      {guided ? (
        <StartGuide
          enabled={
            (real ? real.planId === "free" && !viewingAs : free) && !welcome && !entering && !quiz
          }
        />
      ) : (
        <Tour
          enabled={
            tours && !firstVisit && !welcome && !entering && !quiz && !joining && !schoolWaits(real)
          }
          showTrial={real?.planId === "free" && !real.hadPlan && !real.inSchool}
          onSeen={keepToured}
        />
      )}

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
        />
      )}
    </div>
  );
}

const NONE: StudentClaim[] = [];

/** The portal, given the signed-in student's data (null shows the stand-ins). `viewingAs`: an admin
 *  is looking as the student. */
export default function Portal({
  data,
  viewingAs = false,
  claims = NONE,
}: {
  data: PortalData | null;
  viewingAs?: boolean;
  /** Parents waiting for this student's yes (ParentAsk.tsx). */
  claims?: StudentClaim[];
}) {
  return (
    <PortalDataProvider data={data}>
      <Suspense>
        <Shell viewingAs={viewingAs} claims={claims} />
      </Suspense>
    </PortalDataProvider>
  );
}
