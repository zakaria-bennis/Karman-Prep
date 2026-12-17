"use client";

// Settings, the Preferences set: Display, Quizzes and calculator, Notifications.
// Every choice here is kept with a signed-in student's account (settingsStore.ts saves it once the
// student stops moving the control). Notifications are saved, but nothing sends them yet.
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { setStillChosen } from "@/lib/painting/motion";
import { Chevron, Group, Row, Seg, Slider, Toggle } from "./settingsControls";
import type { PaneProps } from "./SettingsPanes";
import { TEXT_NAMES, clock, setSetting, useSettings } from "./settingsStore";
import styles from "./settings.module.css";

export function Look({ dark, onDark }: PaneProps) {
  const s = useSettings();
  return (
    <>
      <Group title="Theme">
        <Seg
          label="Theme"
          value={dark ? "dark" : "light"}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          onChange={(look) => onDark(look === "dark")}
        />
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
  ["Enter", "Check, then next"],
  ["← →", "Back and next"],
  ["C", "Calculator"],
  ["R", "Reference"],
  ["X", "Cross out answers"],
  ["H", "Highlighter"],
  ["P", "Pencil"],
  ["E", "Eraser"],
  ["M", "Mark for review"],
  ["S", "Bookmark"],
  ["+ −", "Text size"],
  ["?", "This list"],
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
          className={styles.fold}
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

export function Notify({ plan }: PaneProps) {
  const s = useSettings();
  const taught = plan !== "practice";
  return (
    <>
      {taught && (
        <Group title={plan === "cohort" ? "Class reminders" : "Session reminders"}>
          <Row name="Email the day before">
            <Toggle
              label="Email the day before"
              on={s.remindEmail}
              onChange={(on) => setSetting("remindEmail", on)}
            />
          </Row>
          <Row name="Text an hour before">
            <Toggle
              label="Text an hour before"
              on={s.remindText}
              onChange={(on) => setSetting("remindText", on)}
            />
          </Row>
        </Group>
      )}
      {taught && (
        <Group title="Chat">
          <Row name="New message alerts">
            <Toggle
              label="Notify me of new messages"
              on={s.notifyChat}
              onChange={(on) => setSetting("notifyChat", on)}
            />
          </Row>
        </Group>
      )}
      <Group title="Daily 10 reminder">
        <Row name="Remind me every day">
          <Toggle
            label="Daily 10 reminder"
            on={s.remindDaily}
            onChange={(on) => setSetting("remindDaily", on)}
          />
        </Row>
        {s.remindDaily && (
          <Row
            name="Reminder time"
            value={clock(s.dailyAt)}
            below={
              <Slider
                label="Daily 10 reminder time"
                value={s.dailyAt}
                min={360}
                max={1320}
                step={30}
                say={clock}
                onChange={(v) => setSetting("dailyAt", v)}
              />
            }
          />
        )}
      </Group>
    </>
  );
}
