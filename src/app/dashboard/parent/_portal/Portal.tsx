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
  startTransition as quietly,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type CSSProperties,
} from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import { PageBar } from "@/components/portal-kit/PageBar";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { AccountMenu } from "@/app/dashboard/student/_portal/More";
import { useFresh } from "./useFresh";
import { useKeptMode, useRailNow } from "@/app/dashboard/student/_portal/useShellEffects";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { OPEN, POP, SLIDE, SLIDE_OVER, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useStill } from "@/lib/painting/useStill";
import { earlyLens, formsFor, type NavForm } from "@/components/portal-kit/navForms";
import { afterTheWayBack } from "@/app/dashboard/student/_portal/play/backCloses";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import type { ParentView } from "@/lib/parent/view";
import { Ctx, isBooking, OneChild, type Ask, type ParentPortal } from "./context";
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
import { BookSheet } from "./BookSheet";
import { WatchSheet } from "./WatchSheet";
import { ChildSwitch } from "./ChildSwitch";
import { Opening, PageGlass } from "./Opening";

const NONE: [] = [];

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
  const [chosen, setPage] = useState<Page>(() => pageOf(asked, child));
  // Back or forward to another child: the page the address names waits for that child
  const [back, setBack] = useState<{ page: string | null } | null>(null);
  const [shownId, setShownId] = useState(child?.id);
  if (child?.id !== shownId) {
    setShownId(child?.id);
    if (back) setPage(pageOf(back.page, child));
    setBack(null);
  }
  // a child switched, or a page a new child does not have (a Pro child has no Schedule): Home, at once
  const page: Page = pagesOf(child).includes(chosen) ? chosen : "home";
  // light or dark: the one choice this browser keeps for every screen (useKeptMode)
  const [dark, setDark] = useKeptMode();
  // null until the screen is known: both menus are drawn meanwhile and CSS shows one (navForms.ts)
  const railNow = useRailNow();
  const rail = railNow === true;
  const [menu, setMenu] = useState(false);
  /* the desktop rail: closed to its icons, open over the page on hover (useHoverRail.ts) */
  const hoverRail = useHoverRail(rail, menu);
  const [asking, setAsking] = useState<Ask | null>(null);
  const hush = useCallback(() => setAsking(null), []);
  const [note, setNote] = useState<{ text: string; ok: boolean; n: number } | null>(null);
  const [pending, startTransition] = useTransition();
  // the day asked for while its page is on the way (Day.tsx names it at once)
  const [tab, setTab] = useState<ComponentProps<typeof Progress>["tab"]>("Score");
  const [coming, setComing] = useState<string | null>(null);
  // the child pressed, until their page is here: the name is marked at once, and another child's score or
  // minutes must never stand under it (2027-01-01)
  const [opening, setOpening] = useState<string | null>(null);
  const dir = useRef(1);

  // on a desktop the profile at the foot of the rail opens Account, so the rail has no row for it
  const formOf = (form: NavForm) => {
    const items = form === "rail" ? railOf(child).filter((p) => p !== "account") : barOf(child);
    // a page the menu has no place for (a day, a taught family's Guarantee on a phone) is opened from
    // Progress, so Progress stays lit; the rail's Account is the profile at its foot
    const under = items.includes(page) || page === "account" ? page : "progress";
    return { items, at: items.indexOf(under) };
  };
  // the form the scripts drive: the rail, also while the screen is not known
  const { items, at } = formOf(railNow === false ? "bar" : "rail");
  useEffect(() => {
    if (page !== chosen) setPage(page);
  }, [chosen, page]);

  // the page is kept in the address, so a reload or a shared link opens the same place, and each page
  // moved to is a step in the browser's history: Back returns to the page before (founder, 2026-12-20)
  const firstPage = useRef(true);
  const pageFor = useRef(child?.id);
  useEffect(() => {
    const url = new URL(window.location.href);
    const was = url.searchParams.get("page") ?? "home";
    // a new child without the page that was open: the step was changing child, so Home takes its place
    const switched = pageFor.current !== child?.id;
    pageFor.current = child?.id;
    // a day is read by the server, so openDay takes the step itself: one made here as well would replace
    // it, and the day would never come
    if (page === "day" && was !== "day") return;
    if (page === "home") url.searchParams.delete("page");
    else url.searchParams.set("page", page);
    if (page !== "day") url.searchParams.delete("day");
    // the first page, or one Back or forward brought, is already where the address says
    if (firstPage.current || was === page || switched)
      window.history.replaceState(window.history.state, "", url);
    else window.history.pushState(null, "", url);
    firstPage.current = false;
  }, [page, child?.id]);
  // each page names its own browser tab, as the server does for the page asked for (page.tsx)
  useEffect(() => void (document.title = `${LABEL[page]} | Karman`), [page]);
  // an open placard is a step of its own at the same address, so Back closes it and the page under it stays. On a
  // phone the sheet takes that step itself (portal-kit/SheetPhone.tsx)
  const over = useRef(false);
  useEffect(() => {
    const open = asking !== null;
    if (open === over.current) return;
    over.current = open;
    const phone = window.matchMedia("(max-width: 699px)").matches;
    if (open && !phone) window.history.pushState({ placard: true }, "", window.location.href);
    // closed by its own button: its step goes too, unless another page took its place
    else if (!open && window.history.state?.placard) window.history.back();
  }, [asking]);
  // Back or forward: the page the address names, if this child has it
  const firstChild = data.children[0]?.id;
  useEffect(() => {
    const step = () => {
      const { searchParams } = new URL(window.location.href);
      const asks = searchParams.get("page");
      over.current = false;
      setAsking(null);
      dir.current = -1;
      setMenu(false);
      // with no child in the address the first one opens (page.tsx)
      const other = (searchParams.get("child") ?? firstChild) !== child?.id;
      setBack(other ? { page: asks } : null);
      if (!other) setPage(pageOf(asks, child));
    };
    window.addEventListener("popstate", step);
    return () => window.removeEventListener("popstate", step);
  }, [child, firstChild]);

  const openDay = useCallback(
    (day?: string) => {
      dir.current = 1;
      setPage("day");
      setComing(day ?? child?.student.today ?? null);
      window.scrollTo({ top: 0 });
      startTransition(() => {
        const url = new URL(window.location.href);
        url.searchParams.set("page", "day");
        if (day) url.searchParams.set("day", day);
        else url.searchParams.delete("day");
        router.push(`${url.pathname}${url.search}`, { scroll: false });
      });
    },
    [router, child?.student.today]
  );
  useEffect(() => {
    if (pending) return;
    setComing(null);
    setOpening(null);
  }, [pending]);
  const go = useCallback(
    (next: Page) => {
      if (next === "day") return openDay();
      const all = railOf(child);
      dir.current = all.indexOf(next) >= all.indexOf(page) ? 1 : -1;
      setBack(null);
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
  // after something sent or saved: the page stays as it is, never dimmed. Once a closing sheet's step is taken back:
  // the router drops what it reads when the browser moves meanwhile
  const refresh = useCallback(
    () => afterTheWayBack(() => quietly(() => router.refresh())),
    [router]
  );
  useFresh(data, child?.upcoming ?? NONE, refresh, page === "chat");
  // an old link to a child no longer connected: said once, and the address names the child shown
  useEffect(() => {
    if (!gone) return;
    say("That student isn't connected to you.", false);
    const url = new URL(window.location.href);
    if (child) url.searchParams.set("child", child.id);
    else url.searchParams.delete("child");
    window.history.replaceState(null, "", url);
  }, [gone, say, child]);
  const pickChild = (id: string) => {
    setOpening(id);
    startTransition(() => {
      const url = new URL(window.location.href);
      url.searchParams.set("child", id);
      router.push(`${url.pathname}${url.search}`, { scroll: false });
    });
  };

  // ---- the lens: the lit glass under the current item, moved by a spring
  const list = useRef<HTMLUListElement>(null);
  const barList = useRef<HTMLUListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const w = useMotionValue(64);
  const placed = useRef(false);
  useLayoutEffect(() => {
    // until the screen is known the lens is placed by CSS (navForms.ts)
    if (railNow === null) return;
    const place = () => {
      const li = (rail ? list : barList).current?.querySelectorAll<HTMLLIElement>("li[data-item]")[
        at
      ];
      if (!li) return;
      const how = still || !placed.current ? STILL : SLIDE;
      animate(x, rail ? 0 : li.offsetLeft, how);
      animate(y, rail ? li.offsetTop : 0, how);
      animate(w, li.offsetWidth, how);
      placed.current = true;
    };
    place();
    const again = () => {
      placed.current = false;
      place();
    };
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [at, rail, railNow, still, items.length, x, y, w]);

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
  // the tutor's and Karman support's words this parent has not seen
  const unread = [...(child?.thread ?? []), ...(child?.letters ?? [])].filter(
    (m) => m.from !== "parent" && !m.readAt
  ).length;
  const several = !!child && data.children.length > 1;
  const offBar = page === "guarantee" && !barOf(child).includes(page);
  const who = data.parent.firstName || data.parent.email || "You";

  const next = pending && opening !== child?.id && data.children.find((c) => c.id === opening);

  return (
    <Ctx.Provider value={value}>
      <div
        className={`kp-shell ${portalFontVars} ${shell.shell} ${styles.portal}`}
        data-mode={dark ? "dark" : "light"}
        data-notice-low={note ? "above-note" : ""}
        suppressHydrationWarning
        style={{ "--frost-k": 0.7 } as CSSProperties}
      >
        <KeptModeScript />
        <EarlyTaps />
        <PortalPlace />

        <motion.nav
          className={shell.nav}
          aria-label="Parent portal"
          {...hoverRail.navProps}
          transition={still ? STILL : OPEN}
        >
          {formsFor(railNow).map((form) => {
            const onBar = form === "bar";
            const { items, at } = formOf(form);
            return (
              <ul
                key={form}
                ref={onBar ? barList : list}
                className={`${shell.items} ${styles.items}`}
                data-form={form}
                data-placed={(onBar && railNow === false) || undefined}
              >
                <motion.li
                  className={shell.lens}
                  data-off={at < 0 || undefined}
                  aria-hidden="true"
                  style={
                    railNow === null
                      ? earlyLens(form, at, items.length)
                      : onBar
                        ? { x, y: 0, width: w }
                        : { x: 0, y, width: "100%" }
                  }
                />
                {items.map((item) => (
                  <li key={`${form} ${item}`} data-item>
                    <motion.button
                      type="button"
                      className={shell.item}
                      aria-current={item === page ? "page" : item === items[at] || undefined}
                      aria-label={
                        item === "account"
                          ? `${who}, account`
                          : item === "chat" && unread
                            ? `${LABEL.chat}, ${unread} unread`
                            : LABEL[item]
                      }
                      whileTap={{ scale: still ? 1 : 0.9 }}
                      transition={POP}
                      onClick={() => go(item)}
                    >
                      <motion.span
                        className={shell.art}
                        animate={{ scale: item === items[at] ? 1.12 : 1 }}
                        transition={still ? STILL : POP}
                      >
                        {item === "account" ? (
                          <span className={styles.face} aria-hidden="true">
                            {who.slice(0, 1).toUpperCase()}
                          </span>
                        ) : (
                          <Icon name={item as ParentIcon} />
                        )}
                        {/* in the icon's box: on the row it lay under the closed rail's edge (2027-01-01) */}
                        {item === "chat" && unread > 0 && (
                          <i className={shell.badge} aria-hidden="true">
                            {unread > 9 ? "9+" : unread}
                          </i>
                        )}
                      </motion.span>
                      <span className={shell.word} data-word>
                        {LABEL[item]}
                      </span>
                    </motion.button>
                  </li>
                ))}
              </ul>
            );
          })}
          {railNow !== false && (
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

        <main
          className={`${shell.main} ${styles.main}`}
          data-pending={(pending && !coming) || undefined}
        >
          {/* on a phone the bar at the bottom names the page, so no title is drawn there (founder, 2026-12-30);
              a screen reader still hears it */}
          <div
            className={`${shell.crumbs} ${styles.crumbs}`}
            data-names={several || undefined}
            data-back={page === "day" || offBar || undefined}
          >
            {child && page === "home" ? (
              <h1 className={several ? styles.hidden : shell.title} key={child.id}>
                {child.firstName}
              </h1>
            ) : child && page === "day" ? (
              <PageBar from={LABEL.progress} onBack={() => go("progress")} name={LABEL.day} />
            ) : (
              <>
                <h1 className={shell.title} key={page}>
                  {child || page === "account" ? LABEL[page] : "Welcome"}
                </h1>
                {/* a taught family's Guarantee is not on the phone's bar: the way back is where it was opened from */}
                {offBar && (
                  <PageBar from={LABEL.progress} onBack={() => go("progress")} only="phone" />
                )}
              </>
            )}
            <ChildSwitch onPick={pickChild} pending={pending} />
          </div>
          {!mounted ? (
            <PageGlass page={page} child={child} />
          ) : !child && page !== "account" ? (
            <div className={styles.page}>
              <LinkFirst />
            </div>
          ) : next ? (
            <Opening name={next.firstName} page={page} />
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
                <OneChild>
                  {page === "home" && <Home />}
                  {page === "progress" && <Progress onDay={openDay} tab={tab} onTab={setTab} />}
                  {page === "guarantee" && <Guarantee />}
                  {page === "chat" && <Chat />}
                  {page === "schedule" && <Schedule />}
                  {page === "account" && <Account />}
                  {page === "day" && <Day coming={pending ? coming : null} onDay={openDay} />}
                </OneChild>
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <Sheet
          ask={asking && !isBooking(asking) && asking.kind !== "watch" ? asking : null}
          onClose={hush}
        />
        <WatchSheet ask={asking?.kind === "watch" ? asking : null} onClose={hush} />
        <BookSheet ask={asking && isBooking(asking) ? asking : null} onClose={hush} />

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
