"use client";

// Settings, the Preferences set: Display, Quizzes and calculator, Notifications.
// Every choice here is kept with a signed-in student's account (settingsStore.ts saves it once the
// student stops moving the control).
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { SkySwitch } from "@/components/shared/SkySwitch";
import { setStillChosen } from "@/lib/painting/motion";
import { Chevron, Group, Row, Seg, Slider, Toggle } from "./settingsControls";
import type { PaneProps } from "./SettingsPanes";
import { TEXT_NAMES, setSetting, useSettings } from "./settingsStore";
import styles from "./settings.module.css";

export function Look({ dark, onDark }: PaneProps) {
  const s = useSettings();
  return (
    <>
      <Group>
        <Row name={dark ? "Dark" : "Light"}>
          <SkySwitch dark={dark} onDark={onDark} />
        </Row>
      </Group>
      <Group>
        <Row
          name="Text size"
          value={TEXT_NAMES[s.textStep]}
          below={
            <Slider
              label="Text size"
              value={s.textStep}
              min={0}
              max={3}
              say={(v) => TEXT_NAMES[v]}
              onChange={(v) => setSetting("textStep", v)}
              low={<span className={styles.small}>A</span>}
              high={<span className={styles.big}>A</span>}
            />
          }
        />
        <Row
          name="Glass transparency"
          value={`${s.clear}%`}
          below={
            <Slider
              label="Transparency"
              value={s.clear}
              min={0}
              max={100}
              onChange={(v) => setSetting("clear", v)}
            />
          }
        />
        <Row name="Reduce motion">
          <Toggle
            label="Reduce motion"
            on={s.still}
            onChange={(on) => (setStillChosen(on), setSetting("still", on))}
          />
        </Row>
      </Group>
    </>
  );
}

const SHORTCUTS: readonly [string, string][] = [
  ["A B C D", "Pick an answer"],
  ["X", "Cross out the answer in focus"],
  ["Enter", "Submit, then next"],
  ["← →", "Back and next"],
  ["P", "Pencil"],
  ["E", "Eraser"],
  ["H", "Highlighter"],
  ["C", "Calculator, when you type the answer"],
  ["R", "Reference sheet"],
  ["Esc", "Close a menu, then put the pencil away"],
  ["S", "Bookmark"],
  ["⌘ or Ctrl Z", "Undo ink"],
  ["⌘ or Ctrl Shift Z", "Redo ink"],
  ["+ −", "Text size"],
  ["?", "The full list, in a quiz"],
];

export function Quiz() {
  const s = useSettings();
  const [keys, setKeys] = useState(false);
  return (
    <>
      <Group title="Calculator">
        <Seg
          label="Calculator angle unit"
          value={s.angle}
          options={[
            { value: "rad", label: "Radians" },
            { value: "deg", label: "Degrees" },
          ]}
          onChange={(angle) => setSetting("angle", angle)}
        />
      </Group>
      <Group>
        <Row name="Show the timer" note="When a quiz starts">
          <Toggle
            label="Show the timer when a quiz starts"
            on={s.showClock}
            onChange={(on) => setSetting("showClock", on)}
          />
        </Row>
        <button
          type="button"
          className={`${styles.fold} ${styles.forKeys}`}
          aria-expanded={keys}
          onClick={() => setKeys(!keys)}
        >
          <b>Keyboard shortcuts</b>
          <Chevron />
        </button>
        <AnimatePresence initial={false}>
          {keys && (
            <motion.dl
              className={styles.keys}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 38 }}
            >
              {SHORTCUTS.map(([key, does]) => (
                <div key={key}>
                  <dt>
                    <kbd>{key}</kbd>
                  </dt>
                  <dd>{does}</dd>
                </div>
              ))}
            </motion.dl>
          )}
        </AnimatePresence>
      </Group>
    </>
  );
}

/** Shown to Cohort and Private only (settingsFolders.ts): nobody else has a session to be reminded of. */
export function Notify({ plan }: PaneProps) {
  const s = useSettings();
  return (
    <Group title={plan === "cohort" ? "Class reminders" : "Session reminders"}>
      <Row name="Email the day before">
        <Toggle
          label="Email the day before"
          on={s.remindEmail}
          onChange={(on) => setSetting("remindEmail", on)}
        />
      </Row>
    </Group>
  );
}
