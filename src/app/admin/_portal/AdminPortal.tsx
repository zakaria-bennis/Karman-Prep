"use client";

// The admin portal's frame (2026-11-30 rebuild): the student portal's world and glass, with the
// admin's own menu. The live landscape behind; a narrow rail of icons on desktop that opens over
// the page on hover; on the phone a bar of five at the bottom whose last item, More, opens the other places.
// The menu's material is the student shell's own CSS (shell.module.css), imported, not copied.
// Dark is the default, like the student portal (founder, 2026-11-18).
import { useHoverRail } from "@/components/portal-kit/useHoverRail";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import { SkySwitch } from "@/components/shared/SkySwitch";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { OPEN, POP, SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useKeptMode, useRailNow } from "@/app/dashboard/student/_portal/useShellEffects";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { useStill } from "@/lib/painting/useStill";
import { cellCss, formsFor, lensAt, type NavForm } from "@/components/portal-kit/navForms";
// the kit before anything that loads the admin styles, so they come after its glass and tokens
import { glass, kitRoot } from "@/components/portal-kit/kit";
import {
  ADMIN_MENU,
  PHONE_BAR,
  isOldTool,
  placeOf,
  titleOf,
  wayBack,
  type AdminPlace,
} from "./nav";
import { PageBar } from "@/components/portal-kit/PageBar";
import { AdminIcon } from "./icons";
import { BackCloses } from "@/app/dashboard/student/_portal/play/backCloses";
import { usePhone } from "@/app/school/_portal/usePhone";
import { BackToList, Beside, useListBeside } from "./beside";
import CommandBar from "./CommandBar";
import { LateWords } from "./late";
import ui from "./admin.module.css";
import barsCss from "./bars.module.css";
import fr from "./frame.module.css";
import "@/components/admin/workbench/tokens.css";
import "@/components/admin/workbench/phone.css";
import "../admin-shell.css";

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
  const title = titleOf(pathname);
  // opened from a list that stays beside it: the way back is to that list, as he left it
  const from = useListBeside();
  const here = placeOf(from?.path ?? pathname);
  const to = wayBack(pathname);
  const up = from && to ? { ...to, label: titleOf(from.path), href: from.url } : to;
  // light or dark: the one choice this browser keeps for every screen (useKeptMode)
  const [dark, chooseDark] = useKeptMode();
  // null until the screen is known: both menus are drawn meanwhile and CSS shows one (navForms.ts)
  const railNow = useRailNow();
  const rail = railNow === true;
  const [account, setAccount] = useState(false);
  const accountId = useId();
  const who = useRef<HTMLButtonElement>(null);
  /* the desktop rail: closed to its icons, open over the page on hover (useHoverRail.ts) */
  const hoverRail = useHoverRail(rail, account);
  const [more, setMore] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const [command, setCommand] = useState(false);
  const { signOut, leaving } = useSignOut();

  /* the items the menu shows: every place on the rail; four and More on the phone */
  const formOf = (form: NavForm) => {
    const items: Array<AdminPlace | "more"> =
      form === "rail" ? ADMIN_MENU.map((m) => m.place) : [...PHONE_BAR, "more"];
    const lit: AdminPlace | "more" = items.includes(here) ? here : "more";
    return { items, lit, at: Math.max(0, items.indexOf(lit)) };
  };
  // the form the scripts drive: the rail, also while the screen is not known
  const { items, at } = formOf(railNow === false ? "bar" : "rail");

  /* the lens: lit glass under the current item, moved by a spring */
  const list = useRef<HTMLUListElement>(null);
  const barList = useRef<HTMLUListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const w = useMotionValue(64);
  const left = useTransform([x, w], ([c, width]: number[]) => c - width / 2);
  const placed = useRef(false);
  const [barW, setBarW] = useState(0);
  useLayoutEffect(() => {
    const el = barList.current;
    if (!el || railNow !== false) return;
    const read = () => setBarW(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [railNow]);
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
  useLayoutEffect(() => {
    if (railNow === null) return;
    const put = () => send(at); // never slid from the rail's place to the bar's
    put();
    // a shorter or taller window moves the rail's rows
    window.addEventListener("resize", put);
    return () => window.removeEventListener("resize", put);
  }, [at, send, railNow]);

  /* Cmd K (or Ctrl K) opens the command bar from anywhere; Escape closes what is open */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommand((c) => !c);
      }
      if (e.key === "Escape") {
        // what had the keyboard goes away with it: back to the button that opened it
        if (document.activeElement?.closest(`[id="${accountId}"]`)) who.current?.focus();
        if (document.activeElement?.closest("[data-more]")) moreButton.current?.focus();
        setAccount(false);
        setMore(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [accountId]);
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
  const phone = usePhone();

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
      className={`kp-shell ${portalFontVars} ${shell.shell} ${ui.admin} ${barsCss.bars}`}
      data-mode={dark ? "dark" : "light"}
      suppressHydrationWarning
      data-admin-root=""
    >
      <KeptModeScript />
      <a className={fr.skip} href="#admin-page">
        Skip to content
      </a>
      {/* no EarlyTaps here: the menu is links, and most of the rest approves, sends or refunds at once */}
      <PortalPlace />
      <motion.nav
        className={`${shell.nav} ${fr.rail}`}
        style={{ "--rows": ADMIN_MENU.length } as CSSProperties}
        aria-label="Admin"
        {...hoverRail.navProps}
        transition={still ? STILL : OPEN}
      >
        {formsFor(railNow).map((form) => {
          const onBar = form === "bar";
          const { items, lit, at } = formOf(form);
          const n = items.length;
          // the bar's lens is placed by CSS until the bar has measured itself
          const early = onBar ? !(railNow === false && barW > 0) : railNow === null;
          return (
            <ul
              key={form}
              ref={onBar ? barList : list}
              className={shell.items}
              data-form={form}
              data-placed={(onBar && railNow === false) || undefined}
            >
              <motion.li
                className={shell.lens}
                style={lensAt(form, at, n, early, { y, left, w })}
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
                    key={`${form} ${item}`}
                    data-item
                    initial={false}
                    animate={onBar ? cellCss(i, n) : undefined}
                    transition={STILL}
                  >
                    {item === "more" ? (
                      <button
                        type="button"
                        ref={moreButton}
                        className={shell.item}
                        aria-expanded={more}
                        aria-current={lit === "more" ? "page" : undefined}
                        onClick={() => setMore((m) => !m)}
                      >
                        {inner}
                      </button>
                    ) : (
                      <Link
                        href={hrefOf(item)}
                        className={shell.item}
                        aria-current={item === here ? "page" : undefined}
                      >
                        {inner}
                      </Link>
                    )}
                  </motion.li>
                );
              })}
            </ul>
          );
        })}
        {railNow !== false && (
          <button
            type="button"
            ref={who}
            className={shell.who}
            data-account
            aria-expanded={account}
            aria-controls={account ? accountId : undefined}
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
            id={accountId}
            role="group"
            aria-label="Account"
            initial={still ? false : { opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 6, transition: { duration: 0.12 } }}
            transition={still ? STILL : POP}
          >
            <Modes dark={dark} choose={chooseDark} />
            <Link className={shell.row} href="/dashboard/student">
              Student view
            </Link>
            <Link className={shell.row} href="/">
              Public site
            </Link>
            <button className={shell.row} type="button" onClick={signOut}>
              {leaving ? "Signing out" : "Sign out"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {more && !rail && (
          <motion.div
            className={fr.moreSheet}
            data-more=""
            role="dialog"
            aria-label="More"
            initial={still ? false : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, transition: { duration: 0.14 } }}
            transition={still ? STILL : POP}
          >
            {phone && <BackCloses onBack={() => setMore(false)} />}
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

      <main id="admin-page" tabIndex={-1} className={`${shell.main} ${fr.main}`}>
        <div className={fr.top}>
          {up ? (
            // a tool says its own name on the page, so its bar says only where it leads
            <PageBar
              from={up.label}
              href={up.href}
              name={isOldTool(pathname) ? undefined : up.name}
              via={from ? BackToList : undefined}
            />
          ) : (
            <h1 className={shell.title} key={title}>
              {title}
            </h1>
          )}
          <button
            type="button"
            className={fr.find}
            onClick={() => setCommand(true)}
            aria-label="Find anyone or anything"
          >
            <SearchGlyph />
            <span className={fr.findWord}>Find</span>
            {/* in the page whatever the screen, shown only beside the rail (frame.module.css), so the
                button never changes width once the screen is known */}
            <kbd className={fr.kbd}>⌘K</kbd>
          </button>
        </div>
        {isOldTool(pathname) ? (
          <div className={`${glass} ${ui.workshop}`}>
            <div className="kp-admin">{children}</div>
          </div>
        ) : (
          /* the kit's root: its greens, tones and marks reach every page, and the sheets a page opens */
          <div className={`${kitRoot} ${ui.page}`}>
            <Beside list={from}>{children}</Beside>
          </div>
        )}
      </main>
      <LateWords />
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
    <div className={shell.look}>
      <span aria-hidden="true">{dark ? "Dark" : "Light"}</span>
      <SkySwitch dark={dark} onDark={choose} />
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
