"use client";

// Settings, inside the Account page (founder, 2026-11-18). Organized for a phone first: the student,
// then the folders in three sets; a folder opens as a page of its own (the title names it and the
// back pill leaves it). With room (useRoom.ts: a computer, a wide iPad) the folders stay at the left and the open one
// is beside them. What is inside each folder: SettingsPanes.tsx and the files it lists. Scholarship
// shows for Cohort students, and after the Cohort for a student who bought it (visibility only); Calendar sync for the taught plans, whose sessions the feed carries.
import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useState } from "react";
import lib from "./library.module.css";
import type { Trail } from "./MistakeLog";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { PLANS } from "./plans";
import { usePortalData } from "./portalData";
import { PANES, type FolderKey, type PaneProps } from "./SettingsPanes";
import { Icon, Say } from "./settingsControls";
import { GoChip } from "./GuaranteeAds";
import { useSettings, useSettingsFailed } from "./settingsStore";
import { Me } from "./shellBits";
import { useSignOut } from "./useSignOut";
import { panel } from "./panels";
import { useBackSteps } from "./backSteps";
import { NAMES, askedFolder, hasCohort, hasGuarantee, setsFor } from "./settingsFolders";
import styles from "./settings.module.css";
import { useStill } from "@/lib/painting/useStill";
import { TWO_PANES, useRoom } from "./useRoom";

const IN = { type: "spring", stiffness: 460, damping: 36, mass: 1 } as const;

export default function Settings({
  rail: computer,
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
  const room = useRoom(TWO_PANES);
  /** The folders and the open one side by side; null until the screen is known. */
  const rail = computer === null ? null : computer || room === true;
  const s = useSettings();
  const unsaved = useSettingsFailed();
  const real = usePortalData();
  const { signOut, leaving } = useSignOut();
  const still = useStill();
  const cohort = hasCohort(real, props.plan);
  const guarantee = hasGuarantee(real, props.plan);
  const sets = setsFor(props.plan, cohort, guarantee);
  const [open, setOpen] = useState<FolderKey | null>(() =>
    askedFolder(folder, props.plan, cohort, guarantee)
  );
  /* with room, a folder is always open beside the list (drawn too before the screen is known) */
  const shown = rail === false ? open : (open ?? "profile");

  // on a phone an open folder is a page of its own: the title names it, the back pill leaves it.
  // Before the screen is known only a folder the address opened is named; the shell names Profile
  // for a desktop (Heading.tsx). This runs before the screen is painted, so the heading's glass is
  // kept, never drawn again.
  useLayoutEffect(() => {
    const page = rail === null ? open : shown;
    onTrail(page ? { name: NAMES[page], back: "Account", go: () => setOpen(null) } : null);
    return () => onTrail(null);
  }, [open, shown, rail, onTrail]);
  useBackSteps({
    owner: "account",
    on: rail === false,
    open: open ? [open] : [],
    show: ([key]) => setOpen(askedFolder(key, props.plan, cohort, guarantee)),
  });
  // beside the list an open folder is no step of its own, but a refresh comes back to it, as a phone's does
  useLayoutEffect(() => {
    const kept: unknown = window.history.state?.kpFolder;
    if (rail && !open && typeof kept === "string")
      setOpen(askedFolder(kept, props.plan, cohort, guarantee));
    // once, when the screen is known
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rail]);
  useEffect(() => {
    if (rail && open && window.history.state?.kpFolder !== open)
      window.history.replaceState({ ...window.history.state, kpFolder: open }, "");
  });
  useEffect(() => {
    if (!open || rail !== false) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, rail]);

  const Pane = shown ? PANES[shown] : null;
  // a choice that did not save is said, never left looking saved (beside the list, or on a phone's
  // open folder, which has no list). It stays in view: the choice can be a screen further down
  const unsavedSay = unsaved && (
    <div className={styles.unsaved}>
      <Say tone="problem" rests>
        That didn&rsquo;t save. Try again.
      </Say>
    </div>
  );
  const list = (
    <div className={styles.side} {...panel(!open)}>
      <section className={`${lib.glass} ${styles.me}`} aria-label="You">
        <span aria-hidden="true">
          <Me />
        </span>
        <b>{s.name || (real ? "No name yet" : "Your name")}</b>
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
                {/* a student no guarantee covers yet is invited to a plan that has one */}
                {key === "guarantee" && <GoChip />}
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
          /* it slides a little into place, readable from the first frame */
          initial={still || rail === null ? false : { x: rail ? 0 : 36, y: rail ? 8 : 0 }}
          animate={{ x: 0, y: 0 }}
          transition={still ? { duration: 0 } : IN}
        >
          {rail === false && unsavedSay}
          <Pane {...props} />
        </motion.div>
      )}
    </div>
  );
}
