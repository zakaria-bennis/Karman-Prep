"use client";

// Small pieces every tutor page uses: the page's name on the sky, an empty state, one sliding
// choice, and a sheet that rises over the page.
import { AnimatePresence, motion, useDragControls, useIsPresent } from "framer-motion";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Empty as KitEmpty, kitRoot } from "@/components/portal-kit/kit";
import { useStill } from "@/lib/painting/useStill";
import { PageBar } from "@/components/portal-kit/PageBar";
import { useBackCloses } from "@/app/dashboard/student/_portal/play/backCloses";
import { OPEN, SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { land } from "./keptFocus";
import t from "./tutor.module.css";

/** A list of students this long has a search over it: a shorter one is read at a glance. */
export const SEARCH_FROM = 8;

/** The page's name, and what sits at the end of its line. With `back`, a way back above it. */
export function Head({
  title,
  back,
  children,
}: {
  title: string;
  back?: { label: string; go: () => void };
  children?: ReactNode;
}) {
  return (
    <div className={t.head}>
      {back ? (
        <PageBar from={back.label} onBack={back.go} name={title} whole />
      ) : (
        <h1 className={shell.title} key={title}>
          {title}
        </h1>
      )}
      {children && <div className={t.headEnd}>{children}</div>}
    </div>
  );
}

export const Chev = () => (
  <svg className={t.chev} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path
      d="M9.5 6.5l5.5 5.5-5.5 5.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Under a box of words that holds no more: whatever was typed or pasted past it was left out. */
export function Full({ of, most }: { of: string; most: number }) {
  return of.length < most ? null : (
    <p className={t.full} role="status">
      This is full at {most.toLocaleString("en-US")} characters. Anything past that was left out.
    </p>
  );
}

/** An empty state, drawn by the kit: what will appear here, and a first step if there is one. */
export function Empty({
  title,
  line,
  children,
}: {
  title: string;
  line: string;
  children?: ReactNode;
}) {
  return (
    <div className={t.empty}>
      <KitEmpty title={title} action={children}>
        {line}
      </KitEmpty>
    </div>
  );
}

/** A group of radios is one Tab stop, and the arrow keys move the choice and the focus: to the one before or
 *  after, round the ends, past any that can't be chosen. */
export function byArrow(e: ReactKeyboardEvent<HTMLElement>) {
  const step =
    e.key === "ArrowRight" || e.key === "ArrowDown"
      ? 1
      : e.key === "ArrowLeft" || e.key === "ArrowUp"
        ? -1
        : 0;
  const all = [
    ...e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]:not(:disabled)"),
  ];
  const at = all.indexOf(e.target as HTMLButtonElement);
  if (!step || at < 0) return;
  e.preventDefault();
  const next = all[(at + step + all.length) % all.length];
  next.click();
  next.focus();
}

/** One sliding choice: the chosen one sits on a lens that glides between them. */
export function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; name: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const still = useStill();
  const group = useId();
  return (
    <div className={t.seg} role="radiogroup" aria-label={label} onKeyDown={byArrow}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          tabIndex={
            o.id === (options.some((x) => x.id === value) ? value : options[0]?.id) ? 0 : -1
          }
          onClick={() => onChange(o.id)}
        >
          {o.id === value && (
            <motion.span
              layoutId={group}
              className={t.segLens}
              transition={still ? STILL : SLIDE}
            />
          )}
          <span style={{ position: "relative" }}>{o.name}</span>
        </button>
      ))}
    </div>
  );
}

/** While it is there, the browser's Back (or a swipe on a phone) closes what it is in instead of leaving the page. */
function BackCloses({ onBack }: { onBack: () => "stay" | void }) {
  useBackCloses(onBack);
  return null;
}

/** On its way out a sheet takes no press: the menu and the page under it can be used at once. From the press that
 *  closes it, not from the first picture of its leaving, which a busy computer draws later. */
function Leaves({ children }: { children: (press?: { pointerEvents: "none" }) => ReactNode }) {
  return children(useIsPresent() ? undefined : { pointerEvents: "none" });
}

const never = () => () => {};
const findShell = () => document.querySelector(".kp-shell");
const noShell = () => null;
/** A phone, where a sheet rises from the foot of the screen and is pulled down to close. */
const isPhone = () => !!window.matchMedia?.("(max-width: 699px)").matches;
const noPhone = () => false;
/** Pulled this far (px) or flicked this fast (px a second), a sheet closes; less, and it goes back up. */
const PULLED = 90;
const FLICKED = 500;

/** How a sheet comes and goes: on a phone by sliding alone, which the slowest one draws smoothly. */
const GROWS = {
  variants: {
    away: { opacity: 0, y: 40, scale: 0.97, filter: "blur(6px)" },
    here: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
    gone: { opacity: 0, y: 30, scale: 0.97, filter: "blur(6px)" },
  },
};
const RISES = {
  variants: {
    away: { opacity: 0, y: 40 },
    here: { opacity: 1, y: 0 },
    gone: (pulled: { current: boolean }) => ({ opacity: 0, y: pulled.current ? 420 : 40 }),
  },
};

/** A sheet over the page. Escape, Back or a press outside closes it; focus goes into it and comes back.
 *  Like the student portal's sheets it is placed on the shell itself, not in the page: the page sits
 *  under the phone's bar of five, so a sheet inside it ran behind the bar. The title and the close
 *  button stay in view while the rest scrolls. */
const Named = createContext<(words: string | null) => void>(() => {});

/** What a step of a box is for, read aloud in the place of the box's title, which may be a person's name alone:
 *  "Cancel session with Ana Ruiz". */
export function Says({ children }: { children: string }) {
  const name = useContext(Named);
  // before the keyboard comes to the title, which is what reads it
  useLayoutEffect(() => {
    name(children);
    return () => name(null);
  }, [name, children]);
  return null;
}

export function Sheet({
  open,
  title,
  wide,
  asks,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  /** It asks before something that can't be taken back: the keyboard starts on the question, so a second Enter
   *  answers nothing. */
  asks?: boolean;
  /** Room for a picture beside a list. */
  wide?: boolean;
  /** Answers "stay" when it asked something first: then Back can be pressed again. */
  onClose: () => "stay" | void;
  children: ReactNode;
}) {
  const still = useStill();
  const box = useRef<HTMLDivElement>(null);
  const [says, setSays] = useState<string | null>(null);
  // the shell, once on the screen (none while the server draws the page, nor in a lone test)
  const shell = useSyncExternalStore(never, findShell, noShell);
  const phone = useSyncExternalStore(never, isPhone, noPhone);
  const pull = useDragControls();
  /** Let go low enough to close: it leaves from there, downward. */
  const pulled = useRef(false);
  // the latest onClose, without re-running the effect: callers pass a new function on every render,
  // which used to pull focus back to the first field each time the page behind redrew
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    pulled.current = false;
    const back = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      // Tab stays inside the sheet: from the last control back to the first, and the other way
      if (e.key !== "Tab" || !box.current) return;
      const all = [
        ...box.current.querySelectorAll<HTMLElement>(
          "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']"
        ),
      ];
      if (all.length === 0) return;
      const first = all[0];
      const last = all[all.length - 1];
      const at = document.activeElement;
      const before = at === first || at === box.current.querySelector("h2");
      if (e.shiftKey && (before || !box.current.contains(at))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (at === last || !box.current.contains(at))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", key);
    // the page behind stays still while the sheet is open, as with the student portal's sheets
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    // on a touch screen a focused field raises the keyboard over the sheet, so focus goes to the
    // first button there; with a mouse and keyboard, typing can start at once
    const touch = window.matchMedia("(pointer: coarse)").matches;
    requestAnimationFrame(() =>
      land(
        // what the sheet itself starts on, or the first field, or the first button; while it is still read and
        // has none, its name
        box.current?.querySelector("[data-start]") ??
          (touch ? null : box.current?.querySelector("textarea, input")) ??
          box.current?.querySelector("button:not([aria-label='Close'])") ??
          box.current?.querySelector("h2")
      )
    );
    return () => {
      window.removeEventListener("keydown", key);
      root.style.overflow = was;
      back?.focus?.();
    };
  }, [open]);
  const sheet = (
    <AnimatePresence>
      {open && (
        <Leaves key="sheet">
          {(press) => (
            <>
              <motion.div
                key="veil"
                className={t.veil}
                initial={still ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={still ? undefined : { opacity: 0 }}
                style={press}
                onClick={onClose}
              />
              <motion.div key="wrap" className={t.sheetWrap} exit={{ opacity: 1 }}>
                <motion.div
                  ref={box}
                  className={t.sheet}
                  data-wide={wide || undefined}
                  role="dialog"
                  aria-modal="true"
                  aria-label={says ?? title}
                  {...(phone ? RISES : GROWS)}
                  initial={still ? false : "away"}
                  animate="here"
                  exit={still ? undefined : "gone"}
                  custom={pulled}
                  drag={phone && "y"}
                  dragListener={false}
                  dragControls={pull}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 1 }}
                  dragMomentum={false}
                  onDragEnd={(_, { offset, velocity }) => {
                    if (offset.y < PULLED && velocity.y < FLICKED) return;
                    pulled.current = true;
                    if (close.current() === "stay") pulled.current = false;
                  }}
                  style={press}
                  transition={still ? STILL : OPEN}
                >
                  <div
                    className={t.sheetHead}
                    onPointerDown={(e) => {
                      if (phone && !(e.target as HTMLElement).closest("button")) pull.start(e);
                    }}
                  >
                    <h2 data-start={asks || undefined} aria-label={says ?? undefined}>
                      {title}
                    </h2>
                    <button type="button" className={t.x} aria-label="Close" onClick={onClose}>
                      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                        <path
                          d="M6 6l12 12M18 6L6 18"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                  {/* the page's own tokens and marks, which the page gives its children in the shell */}
                  <div className={`${kitRoot} ${t.sheetBody}`}>
                    <Named.Provider value={setSays}>{children}</Named.Provider>
                  </div>
                </motion.div>
              </motion.div>
            </>
          )}
        </Leaves>
      )}
    </AnimatePresence>
  );
  return (
    <>
      {open && <BackCloses onBack={() => close.current()} />}
      {shell ? createPortal(sheet, shell) : sheet}
    </>
  );
}
