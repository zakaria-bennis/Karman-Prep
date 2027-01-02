"use client";

// The page under the student portal's menu (Shell.tsx): the heading and the open tab. Memoised, so the
// menu's own changes (the pointer moving down the rail, the rail opening, the account menu) never draw
// it again; it draws when something it shows changes (launch checklist, "Unnecessary React re-renders
// removed", 2026-12-10; shellRenders.test.tsx). Every function Shell gives it is kept the same between
// draws for that reason.
import {
  Suspense,
  memo,
  startTransition,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useStill } from "@/lib/painting/useStill";
import styles from "./shell.module.css";
import Library, { DomainPage, LevelPage, type Section } from "./Library";
import { SKILLS72 } from "@/lib/skills/ids72";
import { useClassPractice } from "./classPractice";
import { usePortalData, useStudent } from "./portalData";
import Homework from "./Homework";
import DidntLoad from "./DidntLoad";
import { LibraryChallenge } from "./HomeworkChallenge";
import { StreakSaverAsk } from "./StreakSaverAsk";
import LibraryHero from "./LibraryHero";
import { StudyPage } from "./StudyPage";
import type { Study } from "./study";
import { LibrarySkills } from "./LibrarySkills";
import { Heading } from "./Heading";
import type { Trail } from "./MistakeLog";
import type { StudentKey } from "./Progress";
import { STATS, type StatKey } from "./progressStats";
import type { OpenSkill } from "./SkillPage";
import { LABEL, labelOf, type Menu, type Page, type Plan } from "./plans";
import { Chat, MistakeLog, Progress, Rewards, Schedule, Settings, SkillPage } from "./lazyTabs";
import { useRailNow } from "./useShellEffects";
import { useMounted } from "./useMounted";
import { useDrawable } from "@/components/portal/FirstDraw";
import { useCameForClass } from "./play/quizUp";
import { TabSkeleton } from "./TabSkeleton";
import { TabWait } from "./LazyWait";
import { SLIDE_OVER } from "./shellMotion";

type Props = {
  page: Page;
  setPage: (page: Page) => void;
  setViaProgress: (via: boolean) => void;
  skill: OpenSkill | null;
  setSkill: (skill: OpenSkill | null) => void;
  section: Section | null;
  setSection: (section: Section | null) => void;
  /** The subject's skills in their folders are open, rather than its full library (libraryPlace.ts). */
  folders: boolean;
  setFolders: (folders: boolean) => void;
  domain: string | null;
  setDomain: (domain: string | null) => void;
  openDomain: ComponentProps<typeof DomainPage>["domain"] | undefined;
  openLevel?: string;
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
  /** The first-run tour is this student's: the challenge's opening waits until it is over. */
  tours: boolean;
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

/** What stands while an open tab's code is on its way; `bare` is a tab that is already drawn. */
function TabFrame({ page, bare, children }: { page: Page; bare: boolean; children: ReactNode }) {
  return bare ? <>{children}</> : <Suspense fallback={<TabWait tab={page} />}>{children}</Suspense>;
}

export const ShellPage = memo(function ShellPage({
  page,
  setPage,
  setViaProgress,
  skill,
  setSkill,
  section,
  setSection,
  folders,
  setFolders,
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
  tours,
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
  /* drawn by the server too: Today on every screen, the others where the browser says it is a phone (FirstDraw.tsx) */
  const today = useDrawable(true);
  const drawn = useDrawable();
  // the boxes of a first visit wait for the class they came for, and the page does not wait for the boxes
  const forClass = useCameForClass();
  /* The skill the server drew, when the address names one (skillLink.ts). It stands without the panels below: they
     would take its place again until its code has come. */
  const [arrived] = useState(mounted ? null : (skill?.name ?? null));
  /* The tab the server drew. It has no waiting frame round it: when the browser takes the page over, React would show
     that frame for a moment in place of the words already being read (phone speed, 2027-01-02). */
  const stands =
    page === "homework"
      ? today
      : page === "progress" || page === "mistakes"
        ? drawn
        : page !== "chat";
  const [arrivedTab] = useState(!mounted && stands ? page : null);
  // what stands here tells the owner's hours, which a device in another time zone must not show yet (FirstDraw.tsx)
  const hours = page === "homework" ? today : (page === "progress" || page === "mistakes") && drawn;
  const railNow = useRailNow();
  const rail = railNow === true;
  const inSkill = page === "library" && skill !== null;
  const inStat = page === "progress" && stat !== null;
  // in class: the page leads back to the student's first page, under their class's name
  const practice = useClassPractice(
    inSkill ? (SKILLS72.find((k) => k.name === skill.name)?.id ?? null) : null
  );

  return (
    <main className={styles.main} data-hours={hours || undefined}>
      <div className={styles.crumbs}>
        {page === "library" && (inSkill || section) && !study ? (
          <Heading
            back={{
              from: practice
                ? practice.className
                : inSkill
                  ? folders
                    ? "Skills"
                    : skill.domain
                  : domain
                    ? (section ?? "Library")
                    : "Library",
              onBack: () => {
                dir.current = -1;
                if (practice && menu.home !== "library") go(menu.home);
                else if (inSkill) setSkill(null);
                else if (domain) setDomain(null);
                else {
                  setSection(null);
                  setFolders(false);
                }
              },
            }}
            name={inLib ?? labelOf(page, menu)}
            nameKey={inLib ?? page}
          />
        ) : inStat || shownTrail || tucked ? (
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
            name={shownTrail?.name ?? (inStat ? STATS[stat].name : labelOf(page, menu))}
            nameKey={shownTrail?.name ?? (inStat ? stat : page)}
          />
        ) : (
          !(page === "library" && !section) && (
            <Heading
              back={null}
              name={inLib ?? labelOf(page, menu)}
              nameKey={inLib ?? page}
              long={page === "library" && (inSkill || section !== null)}
              desk={desk}
            />
          )
        )}
        {/* where the phone's five are taken, the Mistake Log is a press away from Progress */}
        {page === "progress" && !stat && !mistakesOnMenu && (
          <button
            type="button"
            className={styles.forth}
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
      {!forClass && !welcome && !entering && <StreakSaverAsk tours={tours} />}
      {page === "library" && !section && (
        <LibraryHero
          onPick={(to, inFolders) => {
            setSection(to);
            setFolders(inFolders);
            window.scrollTo({ top: 0 });
          }}
          onSkill={(from, next) => {
            dir.current = 1;
            setSection(from);
            setFolders(true);
            setSkill(next);
          }}
        />
      )}
      {homeIsLibrary && !guided && page === "library" && !section && !welcome && !entering && (
        <LibraryChallenge tours={tours} />
      )}
      {/* opening a skill slides its page in from the right, over the Library; going back slides it away */}
      {page === "library" && section && (
        <AnimatePresence mode="wait" initial={false} custom={dir.current}>
          <motion.div
            key={
              study
                ? "study"
                : skill
                  ? `skill ${skill.name}`
                  : folders
                    ? `skills ${section}`
                    : openDomain
                      ? // one page for all of a subject's domains: switching between them slides nothing
                        `domain ${section}`
                      : (domain ?? section)
            }
            custom={dir.current}
            variants={SLIDE_OVER}
            initial={still ? false : "from"}
            animate="here"
            exit={still ? undefined : "gone"}
          >
            {study ? (
              <StudyPage study={study} />
            ) : skill && skill.name === arrived ? (
              <SkillPage skill={skill} drawn={!mounted} />
            ) : skill ? (
              <Suspense fallback={<TabWait tab="library" />}>
                <SkillPage skill={skill} />
              </Suspense>
            ) : folders ? (
              mounted ? (
                <LibrarySkills
                  section={section}
                  onSkill={(next) => {
                    dir.current = 1;
                    setSkill(next);
                    window.scrollTo({ top: 0 });
                  }}
                />
              ) : (
                <TabSkeleton tab="library" />
              )
            ) : openLevel ? (
              <LevelPage
                section={section}
                standing={openLevel}
                onOpen={(next) => {
                  dir.current = 1;
                  setSkill(next);
                  window.scrollTo({ top: 0 });
                }}
              />
            ) : openDomain ? (
              <DomainPage
                section={section}
                domain={openDomain}
                onDomain={setDomain}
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
      <TabFrame page={page} bare={arrivedTab === page}>
        {unread && <DidntLoad />}
        {!unread &&
          !(page === "homework" ? today : page === "chat" ? mounted : drawn) &&
          ["progress", "chat", "homework", "mistakes"].includes(page) &&
          (forClass || !welcome) && <TabSkeleton tab={page} />}
        {/* Progress: choosing a number slides its own page in, the same way a skill does */}
        {page === "progress" && drawn && !unread && (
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
        {page === "chat" &&
          (menu.rail.includes("chat") || real?.refundedChat === "closed") &&
          mounted && <Chat key={plan} rail={rail} alone={plan === "private"} onTrail={setTrail} />}
        {page === "homework" && (forClass || (!welcome && !entering)) && today && (
          <Homework
            // yesterday's ticks are not today's, nor is the last Challenge's, which has a day of its own
            key={`${real?.student.today} ${real?.today.shared}`}
            examOpen={examOpen}
            tours={tours}
            onTrail={setTrail}
            planned={menu.today === true || Boolean(real?.homework?.plan)}
          />
        )}
        {page === "schedule" && plan === "private" && !unread && <Schedule onGo={go} />}
        {page === "rewards" && !unread && (
          <Rewards rail={railNow} onTrail={setTrail} onSkill={openSkill} />
        )}
        {page === "account" && (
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
        {page === "mistakes" && drawn && !unread && (
          <MistakeLog
            key={student}
            rail={rail}
            student={realOrStandIn}
            flags={plan !== "practice"}
            onSkill={openSkill}
            onTrail={setTrail}
          />
        )}
      </TabFrame>
    </main>
  );
});
