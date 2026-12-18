"use client";
/*
 * The school portal's frame, on the student portal's own materials (its shell.module.css and
 * springs): the live landscape behind, a slim glass rail at the left on a desktop that opens under the
 * pointer, a bar of pictures at the bottom of a phone, and the account menu (light or dark, sign out).
 * Pages are routes under /school, so the frame stays put and the landscape keeps flying between them.
 * Dark by default, like the student portal; the choice is kept in this browser.
 */
import { useHoverRail } from "@/components/portal-kit/useHoverRail";
import { AnimatePresence, MotionConfig, animate, motion, useMotionValue } from "framer-motion";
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
import { buzz } from "@/app/dashboard/student/_portal/buzz";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { useKeptMode, useRailNow } from "@/app/dashboard/student/_portal/useShellEffects";
import { earlyLens, formsFor } from "@/components/portal-kit/navForms";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { kit, kitRoot } from "@/components/portal-kit/kit";
import { useCalm } from "./useCalm";
import { Celebration } from "./Celebrate";
import { SchoolIcon, type SchoolIconName } from "./icons";
import s from "./school.module.css";
import { RailBrand } from "@/components/portal-kit/PortalBrand";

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
];
/** Teachers and Billing open from School, and light it. */
const UNDER_SCHOOL = ["/school/teachers", "/school/billing"];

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
  // null until the screen is known: both menus are drawn meanwhile and CSS shows one (navForms.ts)
  const railNow = useRailNow();
  const rail = railNow === true;
  // light or dark: the one choice this browser keeps for every screen (useKeptMode)
  const [dark, setDark] = useKeptMode();
  const [menu, setMenu] = useState(false);
  /* the desktop rail: closed to its icons, open over the page on hover (useHoverRail.ts) */
  const hoverRail = useHoverRail(rail, menu);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const items = all;
  const lit = UNDER_SCHOOL.some((p) => path.startsWith(p))
    ? all.find((i) => i.href === "/school/overview")
    : navFor(path, all);
  const at = lit ? items.indexOf(lit) : -1;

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

  const chooseDark = setDark;

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    if (tone !== "ok") buzz(20);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  /* the lens: lit glass under the current item, carried by a spring */
  const list = useRef<HTMLUListElement>(null);
  const barList = useRef<HTMLUListElement>(null);
  // driven by motion values, as the parent portal's lens is: animating from no target to a first one
  // left the lens 0 wide on a phone (measured 2026-12-09), so the current tab was never lit
  const lx = useMotionValue(0);
  const ly = useMotionValue(0);
  const lw = useMotionValue(0);
  const lh = useMotionValue(0);
  const [lensOn, setLensOn] = useState(false);
  const placed = useRef(false);
  useLayoutEffect(() => {
    // until the screen is known the lens is placed by CSS (navForms.ts)
    if (railNow === null) return;
    const ul = (rail ? list : barList).current;
    const place = () => {
      const li = ul?.querySelectorAll<HTMLLIElement>("li[data-item]")[at];
      if (!li) {
        setLensOn(false);
        placed.current = false;
        return;
      }
      const how = still || !placed.current ? STILL : SLIDE;
      animate(lx, rail ? 0 : li.offsetLeft, how);
      animate(ly, rail ? li.offsetTop : 0, how);
      animate(lw, rail ? (ul?.clientWidth ?? li.offsetWidth) : li.offsetWidth, how);
      animate(lh, li.offsetHeight, how);
      placed.current = true;
      setLensOn(true);
    };
    place();
    const watch = new ResizeObserver(place);
    if (ul) watch.observe(ul);
    return () => watch.disconnect();
  }, [at, rail, railNow, still, items.length, lx, ly, lw, lh]);

  const first = name.split(" ")[0] || "You";

  return (
    <ToastContext.Provider value={toast}>
      <MotionConfig reducedMotion="user">
        <div
          className={`kp-shell ${portalFontVars} ${shell.shell} ${s.frame}`}
          data-mode={dark ? "dark" : "light"}
          suppressHydrationWarning
          data-school-frame
        >
          <KeptModeScript />
          <PortalFlight />
          <motion.nav
            className={shell.nav}
            aria-label="School portal"
            {...hoverRail.navProps}
            transition={still ? STILL : OPEN}
          >
            <RailBrand />
            {formsFor(railNow).map((form) => {
              const onBar = form === "bar";
              // on a phone the profile picture is the bar's last cell
              const n = items.length + (onBar ? 1 : 0);
              return (
                <ul
                  key={form}
                  ref={onBar ? barList : list}
                  className={`${shell.items} ${s.items}`}
                  data-count={items.length}
                  data-form={form}
                  data-placed={(onBar && railNow === false) || undefined}
                >
                  <motion.li
                    className={shell.lens}
                    aria-hidden="true"
                    data-off={(railNow === null ? at < 0 : !lensOn) || undefined}
                    style={
                      railNow === null
                        ? earlyLens(form, at, n)
                        : { x: lx, y: ly, width: lw, height: lh }
                    }
                  />
                  {items.map((item, i) => {
                    const here = i === at;
                    return (
                      <li key={`${form} ${item.href}`} data-item className={s.slot}>
                        <motion.div whileTap={{ scale: still ? 1 : 0.9 }} transition={POP}>
                          <Link
                            href={item.href}
                            className={shell.item}
                            aria-current={lit === item ? "page" : undefined}
                            aria-label={item.label}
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
                  {onBar && (
                    <li key="bar account" data-item className={s.slot}>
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
              );
            })}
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

          {/* the kit's root: its greens, tones and marks reach every page (sheets carry it too) */}
          <main className={`${shell.main} ${kitRoot} ${s.main}`}>{children}</main>

          <Celebration />
          <div className={`${s.toasts} ${kit.kit}`} aria-live="polite">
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
