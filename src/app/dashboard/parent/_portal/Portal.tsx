"use client";

// The parent portal (/dashboard/parent): the student portal's own world, frame and motion, with the
// parent's pages. The live landscape is behind; the menu is the same frosted glass (a rail on a
// desktop that opens on hover, a bar of five on a phone) with the lit lens that springs to the page.
//   ?child=<id>   which student is open (a parent may have several)
//   ?page=        home | progress | guarantee | chat | schedule | account
import { useHoverRail } from "@/components/portal-kit/useHoverRail";
import { AnimatePresence, animate, motion, useMotionValue } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import PortalFlight from "@/components/portal/PortalFlight";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { AccountMenu } from "@/app/dashboard/student/_portal/More";
import { useKeptMode, useRailNow } from "@/app/dashboard/student/_portal/useShellEffects";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { OPEN, POP, SLIDE, SLIDE_OVER, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useStill } from "@/lib/painting/useStill";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import type { ParentView } from "@/lib/parent/view";
import { Ctx, type Ask, type ParentPortal } from "./context";
import { Icon, type ParentIcon } from "./icons";
import { LABEL, barOf, pageOf, pagesOf, railOf, type Page } from "./nav";
import { kitRoot } from "@/components/portal-kit/kit";
import styles from "./styles";
import { Home } from "./Home";
import { Progress } from "./Progress";
import { Guarantee } from "./Guarantee";
import { Chat } from "./Chat";
import { Schedule } from "./Schedule";
import { Account } from "./Account";
import { Day } from "./Day";
import { LinkFirst } from "./LinkFirst";
import { Sheet } from "./Sheet";
import { ChildSwitch } from "./ChildSwitch";

export default function Portal({
  data,
  asked,
  gone = false,
}: {
  data: ParentView;
  asked: string | null;
  /** The child in the address is no longer connected to this parent. */
  gone?: boolean;
}) {
  const router = useRouter();
  const still = useStill();
  /* every page shows days and times in the parent's own clock, so the pages wait for the browser
     (the server's clock is not the parent's), as the student portal's do */
  const mounted = useMounted();
  const child = data.child;
  const [page, setPage] = useState<Page>(() => pageOf(asked, child));
  // light or dark: the one choice this browser keeps for every screen (useKeptMode)
  const [dark, setDark] = useKeptMode();
  // the rail is drawn once the screen is known (useRailNow)
  const rail = useRailNow() === true;
  const [menu, setMenu] = useState(false);
  /* the desktop rail: closed to its icons, open over the page on hover (useHoverRail.ts) */
  const hoverRail = useHoverRail(rail, menu);
  const [asking, setAsking] = useState<Ask | null>(null);
  const [note, setNote] = useState<{ text: string; ok: boolean; n: number } | null>(null);
  const [pending, startTransition] = useTransition();
  const dir = useRef(1);

  // a child switched, or a page a new child does not have: back to a page they have
  // on a desktop the profile at the foot of the rail opens Account, so the rail has no row for it
  const items = rail ? railOf(child).filter((p) => p !== "account") : barOf(child);
  useEffect(() => {
    if (!pagesOf(child).includes(page)) setPage("home");
  }, [child, page]);

  // the page is kept in the address, so a reload or a shared link opens the same place
  useEffect(() => {
    const url = new URL(window.location.href);
    if (page === "home") url.searchParams.delete("page");
    else url.searchParams.set("page", page);
    if (page !== "day") url.searchParams.delete("day");
    window.history.replaceState(null, "", url);
  }, [page]);

  const openDay = useCallback(
    (day?: string) => {
      dir.current = 1;
      setPage("day");
      window.scrollTo({ top: 0 });
      startTransition(() => {
        const url = new URL(window.location.href);
        url.searchParams.set("page", "day");
        if (day) url.searchParams.set("day", day);
        else url.searchParams.delete("day");
        router.push(`${url.pathname}${url.search}`, { scroll: false });
      });
    },
    [router]
  );
  const go = useCallback(
    (next: Page) => {
      if (next === "day") return openDay();
      const all = railOf(child);
      dir.current = all.indexOf(next) >= all.indexOf(page) ? 1 : -1;
      setPage(next);
      setMenu(false);
      window.scrollTo({ top: 0 });
    },
    [child, page, openDay]
  );
  const say = useCallback((text: string, ok = true) => {
    setNote((n) => ({ text, ok, n: (n?.n ?? 0) + 1 }));
  }, []);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 3600);
    return () => window.clearTimeout(t);
  }, [note]);
  const refresh = useCallback(() => startTransition(() => router.refresh()), [router]);
  // an old link to a child no longer connected: said once, and the address names the child shown
  useEffect(() => {
    if (!gone) return;
    say("That student isn't connected to you.", false);
    const url = new URL(window.location.href);
    if (child) url.searchParams.set("child", child.id);
    else url.searchParams.delete("child");
    window.history.replaceState(null, "", url);
  }, [gone, say, child]);
  const pickChild = (id: string) =>
    startTransition(() => {
      const url = new URL(window.location.href);
      url.searchParams.set("child", id);
      router.push(`${url.pathname}${url.search}`, { scroll: false });
    });

  // ---- the lens: the lit glass under the current item, moved by a spring
  const list = useRef<HTMLUListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const w = useMotionValue(64);
  const placed = useRef(false);
  // the phone bar's pictures wait unseen until they are placed (data-places opts in to that wait in
  // shell.module.css), so they never show stacked at the bar's left edge for a frame
  const [barPlaced, setBarPlaced] = useState(false);
  const at = items.indexOf(page);
  useLayoutEffect(() => {
    const place = () => {
      const li = list.current?.querySelectorAll<HTMLLIElement>("li[data-item]")[at];
      if (!li) return;
      const how = still || !placed.current ? STILL : SLIDE;
      animate(x, rail ? 0 : li.offsetLeft, how);
      animate(y, rail ? li.offsetTop : 0, how);
      animate(w, li.offsetWidth, how);
      placed.current = true;
    };
    // the bar is laid out once this runs, even on a page with no item of its own (Guarantee)
    setBarPlaced(true);
    place();
    const again = () => {
      placed.current = false;
      place();
    };
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [at, rail, still, items.length, x, y, w]);

  // the desktop's account menu closes on Escape or a press outside it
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

  const value = useMemo<ParentPortal>(
    () => ({ data, child, rail, still, dark, setDark, go, ask: setAsking, say, refresh }),
    [data, child, rail, still, dark, setDark, go, say, refresh]
  );
  const who = data.parent.firstName || data.parent.email || "You";

  return (
    <Ctx.Provider value={value}>
      <div
        className={`kp-shell ${portalFontVars} ${shell.shell} ${styles.portal}`}
        data-mode={dark ? "dark" : "light"}
        suppressHydrationWarning
        style={{ "--frost-k": 0.7 } as CSSProperties}
      >
        <KeptModeScript />
        <PortalFlight world={WORLD} />

        <motion.nav
          className={shell.nav}
          aria-label="Parent portal"
          {...hoverRail.navProps}
          transition={still ? STILL : OPEN}
        >
          <ul
            ref={list}
            className={`${shell.items} ${styles.items}`}
            data-places=""
            data-placed={rail || barPlaced || undefined}
          >
            <motion.li
              className={shell.lens}
              data-off={at < 0 || undefined}
              aria-hidden="true"
              style={rail ? { x: 0, y, width: "100%" } : { x, y: 0, width: w }}
            />
            {items.map((item) => (
              <li key={item} data-item>
                <motion.button
                  type="button"
                  className={shell.item}
                  aria-current={item === page ? "page" : undefined}
                  aria-label={item === "account" ? `${who}, account` : LABEL[item]}
                  whileTap={{ scale: still ? 1 : 0.9 }}
                  transition={POP}
                  onClick={() => go(item)}
                >
                  <motion.span
                    className={shell.art}
                    animate={{ scale: item === page ? 1.12 : 1 }}
                    transition={still ? STILL : POP}
                  >
                    {item === "account" ? (
                      <span className={styles.face} aria-hidden="true">
                        {who.slice(0, 1).toUpperCase()}
                      </span>
                    ) : (
                      <Icon name={item as ParentIcon} />
                    )}
                  </motion.span>
                  <span className={shell.word} data-word>
                    {LABEL[item]}
                  </span>
                </motion.button>
              </li>
            ))}
          </ul>
          {rail && (
            <button
              type="button"
              className={shell.who}
              data-account
              aria-label={`${who}, menu`}
              aria-haspopup="menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <span className={shell.face} aria-hidden="true">
                <b className={styles.faceLetter}>{who.slice(0, 1).toUpperCase()}</b>
              </span>
              <span className={shell.word}>
                {who}
                <small>Parent</small>
              </span>
            </button>
          )}
        </motion.nav>

        <AccountMenu
          open={menu && rail}
          still={still}
          dark={dark}
          onDark={setDark}
          onSettings={() => go("account")}
          onClose={() => setMenu(false)}
        />

        <main className={`${shell.main} ${styles.main}`} data-pending={pending || undefined}>
          <div className={`${shell.crumbs} ${styles.crumbs}`}>
            {child && page === "home" ? (
              <ChildSwitch onPick={pickChild} />
            ) : (
              <>
                {page === "day" && (
                  <button type="button" className={shell.back} onClick={() => go("home")}>
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path d="M14.500 6.500L9 12l5.500 5.500" />
                    </svg>
                    Home
                  </button>
                )}
                <h1 className={shell.title} key={page}>
                  {child || page === "account" ? LABEL[page] : "Welcome"}
                </h1>
              </>
            )}
            {child && page !== "home" && data.children.length > 1 && (
              <span className={styles.whose}>{child.firstName}</span>
            )}
          </div>
          {!mounted ? null : !child && page !== "account" ? (
            <LinkFirst />
          ) : (
            <AnimatePresence mode="wait" initial={false} custom={dir.current}>
              <motion.div
                key={`${page} ${child?.id ?? ""}`}
                className={`${kitRoot} ${styles.page}`}
                custom={dir.current}
                variants={SLIDE_OVER}
                initial={still ? false : "from"}
                animate="here"
                exit={still ? undefined : "gone"}
              >
                {page === "home" && <Home />}
                {page === "progress" && <Progress />}
                {page === "guarantee" && <Guarantee />}
                {page === "chat" && <Chat />}
                {page === "schedule" && <Schedule />}
                {page === "account" && <Account />}
                {page === "day" && <Day onDay={openDay} />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <Sheet ask={asking} onClose={() => setAsking(null)} />

        <AnimatePresence>
          {note && (
            <motion.p
              key={note.n}
              className={styles.note}
              data-ok={note.ok || undefined}
              role="status"
              initial={still ? false : { opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={still ? undefined : { opacity: 0, y: 8 }}
              transition={still ? STILL : POP}
            >
              {note.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

/* the landscape's flight is kept across every page and child of the visit */
const WORLD = {};
