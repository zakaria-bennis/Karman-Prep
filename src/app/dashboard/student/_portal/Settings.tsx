"use client";

// Settings, inside the Account page (founder, 2026-11-18). Organized for a phone first: the student,
// then the folders in three sets; a folder opens as a page of its own (the title names it and the
// back pill leaves it). With room (the desktop rail) the folders stay at the left and the open one
// is beside them. What is inside each folder: SettingsPanes.tsx and the files it lists. Scholarship
// shows for Cohort students, and after the Cohort for a student who bought it (visibility only); Calendar sync for the taught plans, whose sessions the feed carries.
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import lib from "./library.module.css";
import type { Trail } from "./MistakeLog";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { PLANS, type Plan } from "./plans";
import { usePortalData } from "./portalData";
import { PANES, type FolderKey, type PaneProps } from "./SettingsPanes";
import { Icon, Say } from "./settingsControls";
import { useSettings, useSettingsFailed } from "./settingsStore";
import { Me } from "./shellBits";
import { useSignOut } from "./useSignOut";
import { panel } from "./panels";
import styles from "./settings.module.css";
import { useStill } from "@/lib/painting/useStill";

const NAMES: Record<FolderKey, string> = {
  profile: "Profile",
  people: "Parent, tutor and class",
  sat: "My SAT",
  scholarship: "Scholarship",
  look: "Display",
  quiz: "Quizzes and calculator",
  notify: "Notifications",
  plan: "Plan and billing",
  calendars: "Calendar sync",
};
/* The folders in three sets, so a student looks in the right place first: who they are, how the
   portal looks, and the account itself. */
function setsFor(plan: Plan, cohort: boolean): { name: string; keys: FolderKey[] }[] {
  return [
    {
      name: "You",
      keys: ["profile", "people", "sat", ...(cohort ? ["scholarship" as const] : [])],
    },
    { name: "Preferences", keys: ["look", "quiz", "notify"] },
    {
      name: "Account",
      keys: ["plan", ...(plan === "practice" ? [] : ["calendars" as const])],
    },
  ];
}

const IN = { type: "spring", stiffness: 460, damping: 36, mass: 1 } as const;

export default function Settings({
  rail,
  folder,
  onTrail,
  ...props
}: PaneProps & {
  /** the desktop rail; null until the screen is known (panels.ts) */
  rail: boolean | null;
  /** A folder to open first (?folder= on the page: the billing, tutor code and class links). */
  folder?: string | null;
  onTrail: (trail: Trail | null) => void;
}) {
  const s = useSettings();
  const unsaved = useSettingsFailed();
  const real = usePortalData();
  const { signOut, leaving } = useSignOut();
  const still = useStill();
  // the Scholarship folder stays after the Cohort plan ends for a student who bought it: the claim
  // comes after the SAT (visibility only, no closing day yet; plans/claim-window.ts)
  const sets = setsFor(
    props.plan,
    real ? real.planId === "cohort" || real.heldCohort === true : props.plan === "cohort"
  );
  const shownKeys: string[] = sets.flatMap((set) => set.keys);
  const [open, setOpen] = useState<FolderKey | null>(() =>
    folder && shownKeys.includes(folder) ? (folder as FolderKey) : null
  );
  /* with room, a folder is always open beside the list (drawn too before the screen is known) */
  const shown = rail === false ? open : (open ?? "profile");

  // on a phone an open folder is a page of its own: the title names it, the back pill leaves it
  useEffect(() => {
    const page = rail === null ? null : shown;
    onTrail(page ? { name: NAMES[page], back: "Account", go: () => setOpen(null) } : null);
    return () => onTrail(null);
  }, [shown, rail, onTrail]);
  useEffect(() => {
    if (!open || rail !== false) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, rail]);

  const Pane = shown ? PANES[shown] : null;
  // a choice that did not save is said, never left looking saved (beside the list, or on a phone's
  // open folder, which has no list)
  const unsavedSay = unsaved && <Say tone="problem">That didn&rsquo;t work. Try again.</Say>;
  const list = (
    <div className={styles.side} {...panel(!open)}>
      <section className={`${lib.glass} ${styles.me}`} aria-label="You">
        <span aria-hidden="true">
          <Me />
        </span>
        <b>{s.name || "Your name"}</b>
        <small>{real ? PLAN_NAMES[real.planId] : PLANS[props.plan].name}</small>
      </section>
      {unsavedSay}
      <nav className={styles.sets} aria-label="Settings">
        {sets.map((set) => (
          <div key={set.name} className={`${lib.glass} ${styles.folders}`}>
            <h3>{set.name}</h3>
            {set.keys.map((key) => (
              <button
                key={key}
                type="button"
                aria-current={rail && shown === key ? "true" : undefined}
                data-here={(rail === null && shown === key) || undefined}
                onClick={() => {
                  setOpen(key);
                  if (rail !== true) window.scrollTo({ top: 0 });
                }}
              >
                <Icon name={key} />
                <b>{NAMES[key]}</b>
              </button>
            ))}
          </div>
        ))}
      </nav>
      <button
        type="button"
        className={`${lib.glass} ${styles.out}`}
        disabled={leaving}
        onClick={() => signOut()}
      >
        {leaving ? "Signing out" : "Sign out"}
      </button>
    </div>
  );

  return (
    <div className={`${lib.library} ${styles.settings}`}>
      {(rail !== false || !open) && list}
      {Pane && shown && (
        <motion.div
          key={shown}
          className={styles.pane}
          {...panel(open !== null)}
          initial={
            still || rail === null ? false : { x: rail ? 0 : 36, y: rail ? 8 : 0, opacity: 0 }
          }
          animate={{ x: 0, y: 0, opacity: 1 }}
          transition={still ? { duration: 0 } : IN}
        >
          {rail === false && unsavedSay}
          <Pane {...props} />
        </motion.div>
      )}
    </div>
  );
}
