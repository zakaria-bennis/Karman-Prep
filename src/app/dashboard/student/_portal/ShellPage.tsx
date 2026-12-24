"use client";

// The page under the student portal's menu (Shell.tsx): the heading and the open tab. Memoised, so the
// menu's own changes (the pointer moving down the rail, the rail opening, the account menu) never draw
// it again; it draws when something it shows changes (launch checklist, "Unnecessary React re-renders
// removed", 2026-12-10; shellRenders.test.tsx). Every function Shell gives it is kept the same between
// draws for that reason.
import {
  useCallback,
  Suspense,
  memo,
  startTransition,
  useEffect,
  useState,
  type ComponentProps,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useStill } from "@/lib/painting/useStill";
import styles from "./shell.module.css";
import Library, { DomainPage, LevelPage, type Section } from "./Library";
import { usePortalData, useStudent } from "./portalData";
import Homework from "./Homework";
import DidntLoad from "./DidntLoad";
import { LibraryChallenge } from "./HomeworkChallenge";
import { StreakSaverAsk } from "./StreakSaverAsk";
import LibraryHero from "./LibraryHero";
import { LibraryWay } from "./libraryWays/LibraryWay";
import { useLibraryWay } from "./libraryWays/useLibraryWay";
import { StudyPage } from "./StudyPage";
import type { Study } from "./study";
import { Heading } from "./Heading";
import type { Trail } from "./MistakeLog";
import type { StudentKey } from "./Progress";
import { STATS, type StatKey } from "./progressStats";
import SkillPage, { type OpenSkill } from "./SkillPage";
import { SKILLS } from "./skills72";
import { LABEL, labelOf, type Menu, type Page, type Plan } from "./plans";
import { Chat, MistakeLog, Progress, Rewards, Schedule, Settings } from "./lazyTabs";
import { useRailNow } from "./useShellEffects";
import { useMounted } from "./useMounted";
import { TabSkeleton } from "./TabSkeleton";
import { SLIDE_OVER } from "./shellMotion";

type Props = {
  page: Page;
  setPage: (page: Page) => void;
  setViaProgress: (via: boolean) => void;
  skill: OpenSkill | null;
  setSkill: (skill: OpenSkill | null) => void;
  section: Section | null;
  setSection: (section: Section | null) => void;
  domain: string | null;
  setDomain: (domain: string | null) => void;
  openDomain: ComponentProps<typeof DomainPage>["domain"] | undefined;
  openLevel: number;
  study: Study | null;
  stat: StatKey | null;
  setStat: (stat: StatKey | null) => void;
  shownTrail: Trail | null;
  setTrail: (trail: Trail | null) => void;
  tucked: boolean;
  inLib: string | null;
  desk: ComponentProps<typeof Heading>["desk"];
  mistakesOnMenu: boolean;
  /** The student's menu: whether Homework is their own study plan, called Today. */
  menu: Menu;
  homeIsLibrary: boolean;
  /** The guided start is up: its first step is the challenge, so the banner stays away. */
  guided: boolean;
  welcome: boolean;
  entering: boolean;
  examOpen: boolean;
  extraTime: ComponentProps<typeof Progress>["extraTime"];
  free: boolean;
  plan: Plan;
  student: StudentKey;
  folder: string | null;
  dark: boolean;
  unread: boolean;
  onDark: (dark: boolean) => void;
  go: (page: Page) => void;
  openSkill: ComponentProps<typeof Progress>["onSkill"];
  /** which way the next page slides in: 1 forward, -1 back */
  dir: { current: number };
};

/** The longest the page you came from waits for the Library's sky. */
const HOLD_MS = 2500;

export const ShellPage = memo(function ShellPage({
  page,
  setPage,
  setViaProgress,
  skill,
  setSkill,
  section,
  setSection,
  domain,
  setDomain,
  openDomain,
  openLevel,
  study,
  stat,
  setStat,
  shownTrail,
  setTrail,
  tucked,
  inLib,
  desk,
  mistakesOnMenu,
  menu,
  homeIsLibrary,
  guided,
  welcome,
  entering,
  examOpen,
  extraTime,
  free,
  plan,
  student,
  folder,
  dark,
  unread,
  onDark,
  go,
  openSkill,
  dir,
}: Props) {
  const still = useStill();
  const real = usePortalData();
  const realOrStandIn = useStudent(student);
  const mounted = useMounted();
  const railNow = useRailNow();
  const rail = railNow === true;
  /* Opening the Library from another page: its sky takes a moment to build, and until it is drawn
     the page you were on stays (at most HOLD_MS), so the bare landscape never shows between them.
     Taps still reach that page; the menu already shows the Library. */
  const [was, setWas] = useState(page);
  const [held, setHeld] = useState<Page | null>(null);
  if (was !== page) {
    setWas(page);
    setHeld(page === "library" && !section && was !== "library" ? was : null);
  }
  useEffect(() => {
    if (!held) return;
    const t = window.setTimeout(() => setHeld(null), HOLD_MS);
    return () => window.clearTimeout(t);
  }, [held]);
  const unhold = useCallback(() => setHeld(null), []);
  /* the design page's test Libraries (libraryWays/LibraryWay.tsx) */
  const way = useLibraryWay();
  const onWaySkill = (next: OpenSkill) => {
    dir.current = 1;
    setSection(SKILLS.Math.some((d) => d.name === next.domain) ? "Math" : "Reading and Writing");
    setDomain(next.domain);
    setSkill(next);
  };
  /* the page on screen: the one held, else the one chosen */
  const view = held ?? page;
  const inSkill = view === "library" && skill !== null;
  const inStat = view === "progress" && stat !== null;

  return (
    <main className={styles.main}>
      <div className={styles.crumbs}>
        {view === "library" && (inSkill || section) && !study && (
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
            name={shownTrail?.name ?? (inStat ? STATS[stat].name : labelOf(view, menu))}
            nameKey={shownTrail?.name ?? (inStat ? stat : view)}
          />
        ) : (
          !(view === "library" && !section) && (
            <Heading
              back={null}
              name={inLib ?? labelOf(view, menu)}
              nameKey={inLib ?? view}
              long={view === "library" && (inSkill || section !== null)}
              desk={desk}
            />
          )
        )}
        {/* where the phone's five are taken, the Mistake Log is a press away from Progress */}
        {view === "progress" && !stat && !mistakesOnMenu && (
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
      {page === "library" &&
        !section &&
        (way && !real ? (
          <LibraryWay way={way} onSkill={onWaySkill} onReady={unhold} />
        ) : (
          <LibraryHero onPick={setSection} onReady={unhold} />
        ))}
      {homeIsLibrary && !guided && view === "library" && !section && !welcome && !entering && (
        <LibraryChallenge />
      )}
      {/* opening a skill slides its page in from the right, over the Library; going back slides it away */}
      {page === "library" && section && (
        <AnimatePresence mode="wait" initial={false} custom={dir.current}>
          <motion.div
            key={study ? "study" : skill ? `skill ${skill.name}` : (domain ?? section)}
            custom={dir.current}
            variants={SLIDE_OVER}
            initial={still ? false : "from"}
            animate="here"
            exit={still ? undefined : "gone"}
          >
            {study ? (
              <StudyPage study={study} />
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
                rail={railNow}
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
      <Suspense fallback={<TabSkeleton tab={view} />}>
        {unread && <DidntLoad />}
        {!unread &&
          !mounted &&
          ["progress", "chat", "homework", "mistakes"].includes(view) &&
          !welcome && <TabSkeleton tab={view} />}
        {/* Progress: choosing a number slides its own page in, the same way a skill does */}
        {view === "progress" && mounted && !unread && (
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
        {view === "chat" && plan !== "practice" && mounted && (
          <Chat key={plan} rail={rail} alone={plan === "private"} onTrail={setTrail} />
        )}
        {view === "homework" && !welcome && !entering && mounted && (
          <Homework examOpen={examOpen} onTrail={setTrail} planned={menu.today === true} />
        )}
        {view === "schedule" && plan === "private" && <Schedule onGo={go} />}
        {view === "rewards" && !unread && <Rewards rail={railNow} onTrail={setTrail} />}
        {view === "account" && (
          <Settings
            rail={railNow}
            folder={folder}
            plan={plan}
            dark={dark}
            onDark={onDark}
            onGo={go}
            onTrail={setTrail}
          />
        )}
        {view === "mistakes" && mounted && !unread && (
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
  );
});
