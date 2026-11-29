"use client";
/*
 * The school portal's frame, on the student portal's own materials (its shell.module.css, springs and
 * sounds): the live landscape behind, a slim glass rail at the left on a desktop that opens under the
 * pointer, a bar of pictures at the bottom of a phone, and the account menu (light or dark, sign out).
 * Pages are routes under /school, so the frame stays put and the landscape keeps flying between them.
 * Dark by default, like the student portal; the choice is kept in this browser.
 */
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import PortalFlight from "@/components/portal/PortalFlight";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { OPEN, POP, SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { buzz, ping, tick } from "@/app/dashboard/student/_portal/sound";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { useCalm } from "./useCalm";
import { SchoolIcon, type SchoolIconName } from "./icons";
import s from "./school.module.css";

export interface NavItem {
  href: string;
  label: string;
  icon: SchoolIconName;
}

const TEACHER: NavItem[] = [
  { href: "/school", label: "Today", icon: "today" },
  { href: "/school/classes", label: "Classes", icon: "classes" },
  { href: "/school/homework", label: "Homework", icon: "homework" },
];
const ADMIN: NavItem[] = [
  ...TEACHER,
  { href: "/school/overview", label: "School", icon: "school" },
  { href: "/school/teachers", label: "Teachers", icon: "teachers" },
  { href: "/school/billing", label: "Billing", icon: "billing" },
];
/** A phone has room for five: the admin's Teachers and Billing open from School. */
const ON_BAR: Record<string, boolean> = { "/school/teachers": false, "/school/billing": false };

/** Which item a path belongs to: the longest href that starts it. */
export function navFor(path: string, items: readonly NavItem[]): NavItem | undefined {
  return [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => path === i.href || path.startsWith(`${i.href}/`));
}

type Toast = { id: number; text: string; tone: "ok" | "error" };
const ToastContext = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
/** Shows a short line over the page: what an action did, or what went wrong. */
export const useToast = () => useContext(ToastContext);

const RAIL = "(min-width: 960px) and (hover: hover)";
const THEME_KEY = "kp-school-theme";

function readDark(): boolean {
  try {
    return localStorage.getItem(THEME_KEY) !== "light";
  } catch {
    return true;
  }
}

export default function Frame({
  admin,
  name,
  school,
  children,
}: {
  admin: boolean;
  name: string;
  school: string;
  children: ReactNode;
}) {
  const path = usePathname() ?? "/school";
  const still = useCalm();
  const all = admin ? ADMIN : TEACHER;
  const [rail, setRail] = useState(false);
  const [dark, setDark] = useState(true);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const items = rail ? all : all.filter((i) => ON_BAR[i.href] !== false);
  const lit = navFor(path, all);
  // on a phone, Teachers and Billing light School, where they open from
  const litBar =
    lit && items.includes(lit) ? lit : items.find((i) => i.href === "/school/overview");
  const at = litBar ? items.indexOf(litBar) : -1;

  useEffect(() => setDark(readDark()), []);
  useEffect(() => {
    document.documentElement.setAttribute("data-kp-mode", dark ? "dark" : "light");
    document.documentElement.setAttribute("data-kp-look", "lit");
  }, [dark]);
  useEffect(() => {
    const m = matchMedia(RAIL);
    const set = () => setRail(m.matches);
    set();
    m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest("[data-account]")) setMenu(false);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", away);
    };
  }, [menu]);

  const chooseDark = (next: boolean) => {
    setDark(next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      /* private window: the choice lasts this visit */
    }
  };

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    if (tone === "ok") ping();
    else buzz(20);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  /* the lens: lit glass under the current item, carried by a spring */
  const list = useRef<HTMLUListElement>(null);
  const [lens, setLens] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const place = () => {
      const li = list.current?.querySelectorAll<HTMLLIElement>("li[data-item]")[at];
      if (!li) return setLens(null);
      setLens({ x: li.offsetLeft, y: li.offsetTop, w: li.offsetWidth, h: li.offsetHeight });
    };
    place();
    const watch = new ResizeObserver(place);
    if (list.current) watch.observe(list.current);
    return () => watch.disconnect();
  }, [at, rail, items.length]);
  const lensMove = still || !placed.current ? STILL : SLIDE;
  useEffect(() => {
    if (lens) placed.current = true;
  }, [lens]);

  const wide = rail && (open || menu);
  const first = name.split(" ")[0] || "You";

  return (
    <ToastContext.Provider value={toast}>
      <MotionConfig reducedMotion="user">
        <div
          className={`kp-shell ${portalFontVars} ${shell.shell} ${s.frame}`}
          data-mode={dark ? "dark" : "light"}
          data-school-frame
        >
          <PortalFlight />
          <motion.nav
            className={shell.nav}
            aria-label="School portal"
            data-open={wide || undefined}
            initial={false}
            animate={rail ? { width: wide ? 232 : 72 } : { width: "auto" }}
            transition={still ? STILL : OPEN}
            onPointerEnter={() => rail && setOpen(true)}
            onPointerLeave={() => setOpen(false)}
            onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
            onBlur={() => setOpen(false)}
          >
            <span className={shell.brand} aria-label="Karman">
              K<i>arman</i>
            </span>
            <ul ref={list} className={`${shell.items} ${s.items}`} data-count={items.length}>
              <motion.li
                className={shell.lens}
                aria-hidden="true"
                data-off={!lens || undefined}
                initial={false}
                animate={
                  lens
                    ? rail
                      ? { x: 0, y: lens.y, width: "100%", height: lens.h }
                      : { x: lens.x, y: 0, width: lens.w, height: lens.h }
                    : undefined
                }
                transition={lensMove}
              />
              {items.map((item, i) => {
                const here = i === at;
                return (
                  <li key={item.href} data-item className={s.slot}>
                    <motion.div whileTap={still ? undefined : { scale: 0.9 }} transition={POP}>
                      <Link
                        href={item.href}
                        className={shell.item}
                        aria-current={lit === item ? "page" : undefined}
                        aria-label={item.label}
                        onClick={() => tick()}
                      >
                        <motion.span
                          className={shell.art}
                          animate={{ scale: here ? 1.12 : 1 }}
                          transition={still ? STILL : POP}
                        >
                          <SchoolIcon name={item.icon} />
                        </motion.span>
                        <span className={shell.word} data-word>
                          {item.label}
                        </span>
                      </Link>
                    </motion.div>
                  </li>
                );
              })}
              {!rail && (
                <li data-item className={s.slot}>
                  <button
                    type="button"
                    className={shell.item}
                    data-account
                    aria-label={`${name}, account`}
                    aria-haspopup="menu"
                    aria-expanded={menu}
                    onClick={() => setMenu(!menu)}
                  >
                    <span className={shell.art}>
                      <span className={s.initial} aria-hidden="true">
                        {first.slice(0, 1)}
                      </span>
                    </span>
                  </button>
                </li>
              )}
            </ul>
            <button
              type="button"
              className={shell.who}
              data-account
              aria-label={`${name}, account`}
              aria-haspopup="menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <span className={shell.face} aria-hidden="true">
                <b className={s.initialFace}>{first.slice(0, 1)}</b>
              </span>
              <span className={shell.word}>
                {name}
                <small>{school}</small>
              </span>
            </button>
          </motion.nav>

          <AccountMenu
            open={menu}
            rail={rail}
            still={still}
            dark={dark}
            onDark={chooseDark}
            onClose={() => setMenu(false)}
            school={school}
            name={name}
          />

          <main className={`${shell.main} ${s.main}`}>{children}</main>

          <div className={s.toasts} aria-live="polite">
            <AnimatePresence initial={false}>
              {toasts.map((t) => (
                <motion.p
                  key={t.id}
                  className={s.toast}
                  data-tone={t.tone}
                  role={t.tone === "error" ? "alert" : "status"}
                  initial={still ? false : { opacity: 0, y: 16, scale: 0.96, filter: "blur(6px)" }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                  exit={still ? undefined : { opacity: 0, y: 8, filter: "blur(6px)" }}
                  transition={still ? STILL : OPEN}
                >
                  {t.text}
                </motion.p>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </MotionConfig>
    </ToastContext.Provider>
  );
}

function AccountMenu({
  open,
  rail,
  still,
  dark,
  onDark,
  onClose,
  school,
  name,
}: {
  open: boolean;
  rail: boolean;
  still: boolean;
  dark: boolean;
  onDark: (dark: boolean) => void;
  onClose: () => void;
  school: string;
  name: string;
}) {
  const { signOut, leaving } = useSignOut();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`${shell.account} ${rail ? "" : s.accountPhone}`}
          role="menu"
          aria-label="Account"
          data-account
          initial={still ? false : { opacity: 0, scale: 0.9, y: 12, filter: "blur(8px)" }}
          animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
          exit={still ? undefined : { opacity: 0, scale: 0.9, y: 12, filter: "blur(8px)" }}
          transition={still ? STILL : OPEN}
        >
          <p className={s.accountWho}>
            <b>{name}</b>
            <small>{school}</small>
          </p>
          <div className={shell.look} role="group" aria-label="Look">
            <button type="button" aria-pressed={!dark} onClick={() => onDark(false)}>
              Light
            </button>
            <button type="button" aria-pressed={dark} onClick={() => onDark(true)}>
              Dark
            </button>
          </div>
          <button
            type="button"
            role="menuitem"
            className={shell.row}
            disabled={leaving}
            onClick={() => (onClose(), signOut())}
          >
            {leaving ? "Signing out" : "Sign out"}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
