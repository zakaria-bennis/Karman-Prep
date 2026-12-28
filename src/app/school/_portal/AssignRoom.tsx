"use client";
// Holds the one Assign sheet of a page, so any button on it (the page's own, a skill's, a student's)
// opens the same sheet on its own choice.
import { createContext, useContext, useState, type ReactNode } from "react";
import type { AssignKit, AssignStart } from "./assignKit";
import AssignSheet from "./AssignSheet";
import { BTN, type BtnTone } from "./btn";
import s from "./school.module.css";

const Room = createContext<((start: AssignStart) => void) | null>(null);

export function AssignRoom({ kit, children }: { kit: AssignKit; children: ReactNode }) {
  const [start, setStart] = useState<AssignStart>({});
  const [open, setOpen] = useState(false);
  // each opening is a fresh sheet, on what was pressed
  const [round, setRound] = useState(0);
  return (
    <Room.Provider
      value={(next) => {
        setStart(next);
        setRound(round + 1);
        setOpen(true);
      }}
    >
      {children}
      <AssignSheet key={round} kit={kit} start={start} open={open} onClose={() => setOpen(false)} />
    </Room.Provider>
  );
}

export function AssignButton({
  start = {},
  tone = "go",
  label = "Assign",
  hears,
  small,
}: {
  start?: AssignStart;
  tone?: BtnTone;
  label?: string;
  /** What a screen reader hears when the label alone is not enough. */
  hears?: string;
  /** On a phone only its plus, to leave the line to a long name beside it. */
  small?: boolean;
}) {
  const open = useContext(Room);
  if (!open) return null;
  return (
    <button
      type="button"
      className={small ? `${BTN[tone]} ${s.plus}` : BTN[tone]}
      aria-label={hears}
      onClick={() => open(start)}
    >
      {tone === "go" && label === "Assign" && (
        <svg className={s.ico} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      )}
      {small ? <span>{label}</span> : label}
    </button>
  );
}
