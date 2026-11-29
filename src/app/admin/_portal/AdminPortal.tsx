"use client";

// The admin portal's frame (2026-11-30 rebuild): the student portal's world and glass, with the
// admin's own menu. The live landscape behind; a slim rail on desktop that opens when the pointer is
// on it; on the phone a bar of five at the bottom whose last item, More, opens the other places.
// The menu's material is the student shell's own CSS (shell.module.css), imported, not copied.
// Dark is the default, like the student portal (founder, 2026-11-18).
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import PortalFlight from "@/components/portal/PortalFlight";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { OPEN, POP, SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useMenuIntent } from "@/app/dashboard/student/_portal/useMenuIntent";
import { useMode, useRail } from "@/app/dashboard/student/_portal/useShellEffects";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { useStill } from "@/lib/painting/useStill";
// the kit before anything that loads the admin styles, so they come after its glass and tokens
import { glass, kitRoot } from "@/components/portal-kit/kit";
import { ADMIN_MENU, PHONE_BAR, isWorkshop, placeOf, titleOf, type AdminPlace } from "./nav";
import { AdminIcon } from "./icons";
import CommandBar from "./CommandBar";
import ui from "./admin.module.css";
import fr from "./frame.module.css";
import "@/components/admin/workbench/tokens.css";
import "../admin-shell.css";

const MODE_KEY = "karman-admin-mode";

export default function AdminPortal({
  name,
  email,
  badges,
  children,
}: {
  name: string | null;
  email: string | null;
  /** Small counts on menu items: what waits on him there. */
  badges: Partial<Record<AdminPlace, number>>;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/admin";
  const router = useRouter();
  const still = useStill();
  const here = placeOf(pathname);
  const title = titleOf(pathname);
  const [dark, setDark] = useState(true);
  useEffect(() => {
    try {
      const kept = localStorage.getItem(MODE_KEY);
      if (kept === "light") setDark(false);
    } catch {
      /* storage blocked: dark */
    }
  }, []);
  const chooseDark = (next: boolean) => {
    setDark(next);
    try {
      localStorage.setItem(MODE_KEY, next ? "dark" : "light");
    } catch {
      /* the choice lasts for this page */
    }
  };
  useMode(dark);
  const [rail, setRail] = useState(false);
  useRail(setRail);
  const [open, setOpen] = useState(false);
  const { openSoon, notYet } = useMenuIntent(setOpen, false);
  const [account, setAccount] = useState(false);
  const [more, setMore] = useState(false);
  const [command, setCommand] = useState(false);
  const { signOut, leaving } = useSignOut();

  /* the items the menu shows: every place on the rail; four and More on the phone */
  const items: Array<AdminPlace | "more"> = rail
    ? ADMIN_MENU.map((m) => m.place)
    : [...PHONE_BAR, "more"];
  const lit: AdminPlace | "more" = items.includes(here) ? here : "more";
  const at = Math.max(0, items.indexOf(lit));

  /* the lens: lit glass under the current item, moved by a spring */
  const list = useRef<HTMLUListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const w = useMotionValue(64);
  const left = useTransform([x, w], ([c, width]: number[]) => c - width / 2);
  const placed = useRef(false);
  const [barW, setBarW] = useState(0);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const read = () => setBarW(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rail]);
  const cellW = barW / Math.max(1, items.length);
  const send = useCallback(
    (i: number) => {
      let to = { x: 0, y: 0, w: 64 };
      if (rail) {
        const li = list.current?.querySelectorAll<HTMLLIElement>("li[data-item]")[i];
        if (li) to = { x: 0, y: li.offsetTop, w: li.offsetWidth };
      } else {
        to = { x: cellW * i + cellW / 2, y: 0, w: cellW };
      }
      const how = still || !placed.current ? STILL : SLIDE;
      animate(x, to.x, how);
      animate(y, to.y, how);
      animate(w, to.w, how);
      placed.current = true;
    },
    [rail, cellW, still, x, y, w]
  );
  useLayoutEffect(() => send(at), [at, send]);

  /* Cmd K (or Ctrl K) opens the command bar from anywhere; Escape closes what is open */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommand((c) => !c);
      }
      if (e.key === "Escape") {
        setAccount(false);
        setMore(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!account) return;
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest("[data-account]")) setAccount(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [account]);
  /* a new page closes the phone's More */
  useEffect(() => setMore(false), [pathname]);

  const wide = rail && (open || account);
  const initial = (name ?? email ?? "A").slice(0, 1).toUpperCase();
  const label = (p: AdminPlace | "more") =>
    p === "more" ? "More" : (ADMIN_MENU.find((m) => m.place === p)?.label ?? p);
  const hrefOf = (p: AdminPlace) => ADMIN_MENU.find((m) => m.place === p)!.href;
  const moreBadge = ADMIN_MENU.filter((m) => !PHONE_BAR.includes(m.place)).reduce(
    (n, m) => n + (badges[m.place] ?? 0),
    0
  );

  return (
    <div
      className={`kp-shell ${portalFontVars} ${shell.shell} ${ui.admin}`}
      data-mode={dark ? "dark" : "light"}
    >
      <PortalFlight />
      {rail && (
        <div
          className={shell.edge}
          aria-hidden="true"
          onPointerEnter={openSoon}
          onPointerLeave={notYet}
        />
      )}
      <motion.nav
        className={shell.nav}
        aria-label="Admin"
        data-open={wide || undefined}
        initial={false}
        animate={rail ? { width: wide ? 232 : 72 } : { width: "auto" }}
        transition={still ? STILL : OPEN}
        onPointerEnter={openSoon}
        onPointerLeave={() => {
          notYet();
          setOpen(false);
        }}
        onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        {/* the word, never a letter mark (founder, 2026-11-25): small in the closed rail, full when open */}
        <Link
          href="/admin"
          className={`${shell.brand} ${fr.brand}`}
          data-wide={wide || undefined}
          aria-label="Karman admin"
        >
          <span className={fr.brandSmall}>Karman</span>
          <span className={fr.brandBig}>Karman</span>
        </Link>
        <ul ref={list} className={shell.items}>
          <motion.li
            className={shell.lens}
            style={rail ? { x: 0, y, width: "100%" } : { x: left, y: 0, width: w }}
            aria-hidden="true"
          />
          {items.map((item, i) => {
            const count = item === "more" ? moreBadge : (badges[item] ?? 0);
            const inner = (
              <>
                <span className={shell.art}>
                  <AdminIcon place={item} />
                  {count > 0 && (
                    <span className={fr.navBadge} aria-hidden="true">
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </span>
                <span className={shell.word} data-word>
                  {label(item)}
                  {count > 0 && <span className={ui.srOnly}>, {count} waiting</span>}
                </span>
              </>
            );
            return (
              <motion.li
                key={rail ? item : `bar ${item}`}
                data-item
                initial={false}
                animate={rail ? undefined : { x: cellW * i, width: cellW }}
                transition={STILL}
              >
                {item === "more" ? (
                  <button
                    type="button"
                    className={shell.item}
                    aria-expanded={more}
                    aria-current={lit === "more" ? "page" : undefined}
                    onClick={() => (tick(), setMore((m) => !m))}
                  >
                    {inner}
                  </button>
                ) : (
                  <Link
                    href={hrefOf(item)}
                    className={shell.item}
                    aria-current={item === here ? "page" : undefined}
                    onClick={() => tick()}
                  >
                    {inner}
                  </Link>
                )}
              </motion.li>
            );
          })}
        </ul>
        {rail && (
          <button
            type="button"
            className={shell.who}
            data-account
            aria-expanded={account}
            onClick={() => setAccount((a) => !a)}
          >
            <span className={shell.face} aria-hidden="true">
              <b className={fr.initial}>{initial}</b>
            </span>
            <span className={shell.word}>
              {name ?? "Admin"}
              <small>{email}</small>
            </span>
          </button>
        )}
      </motion.nav>

      <AnimatePresence>
        {account && (
          <motion.div
            className={shell.account}
            data-account
            role="menu"
            initial={still ? false : { opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 6, transition: { duration: 0.12 } }}
            transition={still ? STILL : POP}
          >
            <Modes dark={dark} choose={chooseDark} />
            <Link className={shell.row} href="/dashboard/student" role="menuitem">
              Student view
            </Link>
            <Link className={shell.row} href="/" role="menuitem">
              Public site
            </Link>
            <button className={shell.row} type="button" role="menuitem" onClick={signOut}>
              {leaving ? "Signing out" : "Sign out"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {more && !rail && (
          <motion.div
            className={fr.moreSheet}
            role="dialog"
            aria-label="More"
            initial={still ? false : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, transition: { duration: 0.14 } }}
            transition={still ? STILL : POP}
          >
            <button
              type="button"
              className={fr.moreSearch}
              onClick={() => (setMore(false), setCommand(true))}
            >
              <SearchGlyph /> Find anyone or anything
            </button>
            <div className={fr.moreGrid}>
              {ADMIN_MENU.filter((m) => !PHONE_BAR.includes(m.place)).map((m) => (
                <Link
                  key={m.place}
                  href={m.href}
                  className={fr.moreItem}
                  aria-current={m.place === here ? "page" : undefined}
                  onClick={() => tick()}
                >
                  <span className={shell.art}>
                    <AdminIcon place={m.place} />
                  </span>
                  {m.label}
                  {(badges[m.place] ?? 0) > 0 && <b className={fr.moreCount}>{badges[m.place]}</b>}
                </Link>
              ))}
            </div>
            <Modes dark={dark} choose={chooseDark} />
            <div className={fr.moreLinks}>
              <Link href="/dashboard/student">Student view</Link>
              <button type="button" onClick={signOut}>
                {leaving ? "Signing out" : "Sign out"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className={`${shell.main} ${fr.main}`}>
        <div className={fr.top}>
          <h1 className={shell.title} key={title}>
            {title}
          </h1>
          <button
            type="button"
            className={fr.find}
            onClick={() => setCommand(true)}
            aria-label="Find anyone or anything"
          >
            <SearchGlyph />
            <span className={fr.findWord}>Find</span>
            {rail && <kbd className={fr.kbd}>⌘K</kbd>}
          </button>
        </div>
        {isWorkshop(pathname) ? (
          <div className={`${glass} ${ui.workshop}`}>
            <div className="kp-admin">{children}</div>
          </div>
        ) : (
          /* the kit's root: its greens, tones and marks reach every page, and the sheets a page opens */
          <div className={`${kitRoot} ${ui.page}`}>{children}</div>
        )}
      </main>
      <CommandBar
        open={command}
        close={() => setCommand(false)}
        go={(href) => {
          setCommand(false);
          router.push(href);
        }}
      />
    </div>
  );
}

function Modes({ dark, choose }: { dark: boolean; choose: (dark: boolean) => void }) {
  return (
    <div className={shell.look} role="group" aria-label="Day or night">
      <button type="button" aria-pressed={!dark} onClick={() => choose(false)}>
        Day
      </button>
      <button type="button" aria-pressed={dark} onClick={() => choose(true)}>
        Night
      </button>
    </div>
  );
}

export function SearchGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}
