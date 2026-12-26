"use client";
/*
 * The school portal's frame, on the student portal's own materials (its shell.module.css and
 * springs): the live landscape behind, a slim glass rail at the left on a desktop that opens under the
 * pointer, a bar of pictures at the bottom of a phone, and the account menu (light or dark, sign out).
 * Pages are routes under /school, so the frame stays put and the landscape keeps flying between them:
 * the page being left stays until the next is ready, and that one slides in from the side it lies on.
 * Dark by default, like the student portal; the choice is kept in this browser.
 */
import { useHoverRail } from "@/components/portal-kit/useHoverRail";
import { AnimatePresence, MotionConfig, animate, motion, useMotionValue } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { OPEN, POP, SLIDE, SLIDE_OVER, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { useKeptMode, useRailNow } from "@/app/dashboard/student/_portal/useShellEffects";
import { earlyLens, formsFor } from "@/components/portal-kit/navForms";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { kitRoot } from "@/components/portal-kit/kit";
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
];
/** Teachers and Billing open from School, and light it. */
const UNDER_SCHOOL = ["/school/teachers", "/school/billing"];

/** Which item a path belongs to: the longest href that starts it. */
export function navFor(path: string, items: readonly NavItem[]): NavItem | undefined {
  return [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => path === i.href || path.startsWith(`${i.href}/`));
}

/** Where a page sits, first to last along the menu and deeper after shallower, so the next page comes
 *  in from the side it is on. */
const placeOf = (path: string, items: readonly NavItem[]): number => {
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
  const [menu, setMenu] = useState(false);
  /* the desktop rail: closed to its icons, open over the page on hover (useHoverRail.ts) */
  const hoverRail = useHoverRail(rail, menu);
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
  const lit = UNDER_SCHOOL.some((p) => on.startsWith(p))
    ? all.find((i) => i.href === "/school/overview")
    : navFor(on, all);
  const at = lit ? items.indexOf(lit) : -1;
  const router = useRouter();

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
                      <motion.div whileTap={{ scale: still ? 1 : 0.9 }} transition={POP}>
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
          onDark={setDark}
          onClose={() => setMenu(false)}
          school={school}
          name={name}
        />

        {/* the kit's root: its greens, tones and marks reach every page (sheets carry it too) */}
        <main className={`${shell.main} ${kitRoot} ${s.main}`}>
          <motion.div
            key={path}
            className={s.turn}
            initial={still || !trail.dir ? false : SLIDE_OVER.from(trail.dir)}
            animate={SLIDE_OVER.here}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </MotionConfig>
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
