"use client";
/*
 * The school portal's frame, on the student portal's own materials (its shell.module.css and
 * springs): the live landscape behind, a slim glass rail at the left on a desktop that opens under the
 * pointer, a bar of pictures at the bottom of a phone, and the way to Account (their own name, light or dark, sign out).
 * Pages are routes under /school, so the frame stays put and the landscape keeps flying between them:
 * the page being left stays until the next is ready, and that one slides in from the side it lies on.
 * Dark by default, like the student portal; the choice is kept in this browser.
 */
import { useHoverRail } from "@/components/portal-kit/useHoverRail";
import { MotionConfig, animate, motion, useMotionValue } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { OPEN, POP, SLIDE, SLIDE_OVER, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useKeptMode, useRailNow } from "@/app/dashboard/student/_portal/useShellEffects";
import { earlyLens, formsFor } from "@/components/portal-kit/navForms";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { kitRoot } from "@/components/portal-kit/kit";
import { Told } from "./Told";
import { useCalm } from "./useCalm";
import { focusNear, useFocusOnArrival, useKeepFocus } from "./useKeepFocus";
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
];
/** Teachers and Billing open from School, and light it. */
const UNDER_SCHOOL = ["/school/teachers", "/school/billing"];
const ACCOUNT = "/school/account";

/** Light or dark, for the Account page's switch: the frame wears it. */
const Mode = createContext<{ dark: boolean; setDark: (dark: boolean) => void } | null>(null);
export const useSchoolMode = () => useContext(Mode)!;

/** Which item a path belongs to: the longest href that starts it. */
export function navFor(path: string, items: readonly NavItem[]): NavItem | undefined {
  return [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => path === i.href || path.startsWith(`${i.href}/`));
}

/** Where a page sits, first to last along the menu and deeper after shallower, so the next page comes
 *  in from the side it is on. */
const placeOf = (path: string, items: readonly NavItem[]): number => {
  if (path.startsWith(ACCOUNT)) return 990;
  const at = UNDER_SCHOOL.some((p) => path.startsWith(p))
    ? items.length
    : items.findIndex((i) => i === navFor(path, items));
  return at * 10 + path.split("/").length;
};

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
  const mode = useMemo(() => ({ dark, setDark }), [dark, setDark]);
  /* the desktop rail: closed to its icons, open over the page on hover (useHoverRail.ts) */
  const hoverRail = useHoverRail(rail, false);
  const items = all;
  // the page last shown, and which way the one now shown lies from it; a menu item pressed is lit at
  // once, before its page is here
  const [trail, setTrail] = useState({ path, dir: 0 });
  const [going, setGoing] = useState<string | null>(null);
  if (trail.path !== path) {
    setTrail({ path, dir: placeOf(path, all) >= placeOf(trail.path, all) ? 1 : -1 });
    setGoing(null);
  }
  const on = going ?? path;
  const account = on.startsWith(ACCOUNT);
  const lit = account
    ? undefined
    : UNDER_SCHOOL.some((p) => on.startsWith(p))
      ? all.find((i) => i.href === "/school/overview")
      : navFor(on, all);
  // Account is the bar's last cell on a phone; the rail's own picture is outside its list
  const at = account ? items.length : lit ? items.indexOf(lit) : -1;
  const router = useRouter();
  useKeepFocus();
  /* a page opened from the menu by keyboard takes the keyboard with it: the open rail lies over the page for as
     long as the keyboard is in it (useHoverRail.ts) */
  const main = useRef<HTMLElement>(null);
  useFocusOnArrival(main);
  const shown = useRef(path);
  useEffect(() => {
    if (shown.current === path) return;
    shown.current = path;
    if (document.activeElement?.closest("nav")) focusNear([main.current!]);
  }, [path]);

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
    <MotionConfig reducedMotion="user">
      <div
        className={`kp-shell ${portalFontVars} ${shell.shell} ${s.frame}`}
        data-mode={dark ? "dark" : "light"}
        suppressHydrationWarning
        data-school-frame
      >
        <KeptModeScript />
        <EarlyTaps />
        <PortalPlace />
        <motion.nav
          className={shell.nav}
          aria-label="School portal"
          {...hoverRail.navProps}
          transition={still ? STILL : OPEN}
        >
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
                      {/* said not to be a tab stop: Framer makes one of whatever can be pressed */}
                      <motion.div
                        tabIndex={-1}
                        whileTap={{ scale: still ? 1 : 0.9 }}
                        transition={POP}
                      >
                        <Link
                          href={item.href}
                          prefetch={false}
                          onPointerEnter={() =>
                            router.prefetch(item.href, { kind: "full" as never })
                          }
                          onNavigate={() => setGoing(item.href)}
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
                    <Link
                      href={ACCOUNT}
                      prefetch={false}
                      onNavigate={() => setGoing(ACCOUNT)}
                      className={shell.item}
                      aria-label={`${name}, account`}
                      aria-current={account ? "page" : undefined}
                    >
                      <span className={shell.art}>
                        <span className={s.initial} aria-hidden="true">
                          {first.slice(0, 1)}
                        </span>
                      </span>
                      <span className={shell.word} data-word>
                        Account
                      </span>
                    </Link>
                  </li>
                )}
              </ul>
            );
          })}
          <Link
            href={ACCOUNT}
            prefetch={false}
            onNavigate={() => setGoing(ACCOUNT)}
            className={shell.who}
            aria-label={`${name}, account`}
            aria-current={account ? "page" : undefined}
          >
            <span className={shell.face} aria-hidden="true">
              <b className={s.initialFace}>{first.slice(0, 1)}</b>
            </span>
            <span className={shell.word}>
              {name}
              <small>{school}</small>
            </span>
          </Link>
        </motion.nav>

        <Told>
          {/* the kit's root: its greens, tones and marks reach every page (sheets carry it too) */}
          <main ref={main} className={`${shell.main} ${kitRoot} ${s.main}`}>
            <motion.div
              key={path}
              className={s.turn}
              initial={still || !trail.dir ? false : SLIDE_OVER.from(trail.dir)}
              animate={SLIDE_OVER.here}
            >
              <Mode.Provider value={mode}>{children}</Mode.Provider>
            </motion.div>
          </main>
        </Told>
      </div>
    </MotionConfig>
  );
}
