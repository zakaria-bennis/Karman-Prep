"use client";
// The call form's school name: as it is typed, the schools that match come up under it, with their towns
// (lib/marketing/school-names.ts). The arrows and Enter choose one, Escape puts the list away. The list
// only helps: a school that is not on it is typed in full, and nothing says it is wrong.
import { useEffect, useRef, useState, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { findSchools, type SchoolName } from "@/lib/marketing/school-names";

export default function SchoolField({
  id,
  start = "",
  onSettled,
  ...input
}: {
  id: string;
  /** What it opens with: the name typed before a reload. */
  start?: string;
  /** The answer, whenever it changes and when the field is left. */
  onSettled: (value: string, left: boolean) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "value" | "onChange" | "onBlur">) {
  const [value, setValue] = useState(start);
  const [found, setFound] = useState<SchoolName[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  /** The newest search: an older one that answers late is dropped. */
  const asked = useRef(0);
  useEffect(() => () => void (asked.current = -1), []);

  const type = (v: string) => {
    setValue(v);
    onSettled(v, false);
    setAt(-1);
    setOpen(true);
    const mine = ++asked.current;
    void findSchools(v).then((list) => mine === asked.current && setFound(list));
  };
  const pick = (s: SchoolName) => {
    const v = `${s.name}, ${s.place}`;
    asked.current++;
    setValue(v);
    setFound([]);
    setOpen(false);
    setAt(-1);
    onSettled(v, false);
  };
  const shown = open && found.length > 0;
  const keys = (e: KeyboardEvent) => {
    if (!shown) return;
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step) {
      e.preventDefault();
      // one place before the first is the field itself
      setAt((i) => ((i + 1 + step + found.length + 1) % (found.length + 1)) - 1);
    } else if (e.key === "Enter" && at >= 0) {
      e.preventDefault();
      pick(found[at]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setAt(-1);
    }
  };

  return (
    <div className="sf">
      <input
        {...input}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={shown && at >= 0 ? `${id}-${at}` : undefined}
        autoComplete="off"
        autoCapitalize="words"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        onChange={(e) => type(e.target.value)}
        onKeyDown={keys}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setAt(-1);
          onSettled(value, true);
        }}
      />
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label="Schools"
        hidden={!shown}
        // The field keeps the cursor, or it is left, the list goes, and the click has nothing to land on.
        // It is the mouse press that leaves a field, and a finger's tap sends one too. Holding the pointer
        // press instead does not stop it in Safari on an iPhone: a tapped school was never written in.
        onMouseDown={(e) => e.preventDefault()}
      >
        {found.map((s, i) => (
          <li
            key={`${s.name}|${s.place}`}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            onClick={() => pick(s)}
          >
            <b>{s.name}</b>
            <span>{s.place}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
