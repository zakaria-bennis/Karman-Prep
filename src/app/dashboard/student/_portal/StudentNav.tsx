"use client";

// The student portal's menu (Shell.tsx): a rail of icons at the left on a desktop that opens over the
// page on hover (useHoverRail.ts), a bar of pictures at the bottom on a phone that turns like a
// carousel (moreBar.ts), and the lens, the lit piece of glass under the current item.
//
// Until the screen is known (`railNow` null: the server's page and the render that hydrates it) both
// lists are drawn and the screen's own width shows one (shell.module.css, data-form); the other is
// display: none. The bar places its pictures, and its lens, in shares of its width, so they are where
// they belong before any script has measured the bar. Once the screen is known only its list is drawn,
// the same element with the same items, so nothing is drawn again (first-paint.spec.ts). Once the bar
// has measured itself its pictures, like its lens, are placed in pixels: a share's offset is counted
// in the picture's own width, which changes as the bar turns, so in shares a picture would bend off
// the straight path the lens takes (bar-turn.spec.ts).
import { useHoverRail } from "@/components/portal-kit/useHoverRail";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { formsFor, lensAt, type NavForm } from "@/components/portal-kit/navForms";
import styles from "./shell.module.css";
import { asCss, inView, shares, slots, strip, waits } from "./moreBar";
import { LABEL, ON_BAR, type Menu, type Page } from "./plans";
import { Me, Unread } from "./shellBits";
import { OPEN, POP, SLIDE, STILL, TURN } from "./shellMotion";
import { Sticker, type StickerName } from "./stickers";
import { useBarLens, useBarWidth } from "./useBar";
import { RailBrand } from "@/components/portal-kit/PortalBrand";

type Form = NavForm;

/** One form of the menu: its items in order, the ones in view, the lit one and where it is.
 *  `away`: the pages the phone's five have no room for (tuckedIn, More.tsx). */
export function navForm(
  form: Form,
  menu: Menu,
  away: readonly Page[],
  turned: boolean,
  want: Page,
  tucked: boolean
) {
  /* with nothing tucked away, More would hold the profile picture alone, so the picture takes
     More's place and the bar never turns (founder, 2026-11-18) */
  const bar: readonly Page[] =
    away.length > 0 ? menu.bar : menu.bar.map((p) => (p === "more" ? "account" : p));
  const items: readonly Page[] = form === "rail" ? menu.rail : away.length ? strip(bar, away) : bar;
  const seen: readonly Page[] =
    form === "rail" ? items : away.length ? inView(bar, away, turned) : bar;
  /* the lit item: the page, when its picture is in view; if not, where it was opened from */
  const lit: Page = seen.includes(want)
    ? want
    : tucked && seen.includes("progress")
      ? "progress"
      : form === "rail"
        ? want
        : "more";
  return { items, seen, lit, at: Math.max(0, items.indexOf(lit)) };
}

export function StudentNav({
  railNow,
  menu: planMenu,
  away,
  turned,
  setTurned,
  want,
  tucked,
  still,
  go,
  open,
  setOpen,
  who,
  planName,
}: {
  /** the desktop rail; null until the screen is known */
  railNow: boolean | null;
  menu: Menu;
  away: readonly Page[];
  /** the bar's second set is in view (More pressed) */
  turned: boolean;
  setTurned: Dispatch<SetStateAction<boolean>>;
  /** the page shown, or the one pressed while it loads */
  want: Page;
  /** the Mistake Log, opened from Progress where the phone's five have no room for it */
  tucked: boolean;
  still: boolean;
  go: (item: Page) => void;
  /** the account menu, opened from the profile at the rail's foot */
  open: boolean;
  setOpen: (open: boolean) => void;
  who: string;
  planName: string;
}) {
  const rail = railNow === true;
  const drawRail = railNow !== false;
  const formOf = (form: Form) => navForm(form, planMenu, away, turned, want, tucked);
  /* the form the scripts drive: the rail, also while the screen is not known */
  const { items, seen, at } = formOf(drawRail ? "rail" : "bar");

  /* ---- the lens: the lit piece of glass under the current item. It is moved by a spring, so a new
     press, or a finger that grabs it, redirects it from wherever it is. ---- */
  const railList = useRef<HTMLUListElement>(null);
  const barList = useRef<HTMLUListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const w = useMotionValue(64);
  const left = useTransform([x, w], ([c, width]: number[]) => c - width / 2);
  const [hover, setHover] = useState<number | null>(null);
  const [hoverY, setHoverY] = useState(0);
  const placed = useRef(false);
  /* the bar's width, and from it where its pictures and lens go (moreBar.ts) */
  const barW = useBarWidth(barList, drawRail);
  const measured = railNow === false && barW > 0;
  const first = planMenu.bar.length;
  const second = away.length > 0 ? away.length + 2 : 1;
  const parts = useMemo(() => shares(first, second, turned), [first, second, turned]);
  const places = useMemo(() => slots(first, second, barW, turned), [first, second, barW, turned]);
  const delays = useMemo(() => waits(first, second, turned), [first, second, turned]);
  /* the strip moves on its spring only when More turned it; a new width just places it */
  const [turnedAt, setTurnedAt] = useState(-1);
  const turning = !still && turnedAt === barW;
  const turn = () => {
    setTurnedAt(barW);
    setTurned(!turned);
  };
  const spot = useCallback(
    (i: number) => {
      if (!rail) {
        const s = places[i] ?? { x: 0, w: 64 };
        return { x: s.x + s.w / 2, y: 0, w: s.w };
      }
      const li = railList.current?.querySelectorAll<HTMLLIElement>("li[data-item]")[i];
      if (!li) return { x: 0, y: 0, w: 64 };
      return { x: 0, y: li.offsetTop, w: li.offsetWidth };
    },
    [rail, places]
  );
  /* what the lens last saw, so it knows a turn of the bar from a new page or a new width */
  const was = useRef({ turned, barW });
  const send = useCallback(
    (i: number, velocity = 0) => {
      const to = spot(i);
      const swung = was.current.turned !== turned;
      if (was.current.barW !== barW) placed.current = false;
      was.current = { turned, barW };
      const how =
        still || !placed.current
          ? STILL
          : swung
            ? { ...TURN, delay: 0.03 }
            : { ...SLIDE, velocity };
      animate(x, to.x, how);
      animate(y, to.y, how);
      animate(w, to.w, how);
      placed.current = true;
    },
    [spot, still, x, y, w, turned, barW]
  );
  useLayoutEffect(() => {
    if (railNow !== null) send(at); // never slid from the rail's place to the bar's
  }, [at, send, items, railNow]);
  useEffect(() => {
    const again = () => {
      placed.current = false;
      send(at);
    };
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [at, send]);

  const nearest = (px: number) => {
    const mid = (i: number) => places[i].x + places[i].w / 2;
    let best = items.indexOf(seen[0]);
    seen.forEach((item) => {
      const i = items.indexOf(item);
      if (Math.abs(mid(i) - px) < Math.abs(mid(best) - px)) best = i;
    });
    return best;
  };
  /* on the phone's bar the lens can be dragged: it follows the finger, and when let go it is thrown
     to the item its speed was carrying it to (useBar.ts) */
  const lens = { items, at, nearest, send, turn, go };
  const { down, move, up, cancel } = useBarLens(x, railNow === false, lens);
  /* the desktop rail: closed to its icons, open over the page on hover; the account menu keeps it open */
  const hoverRail = useHoverRail(rail, open);

  /** One list: the rail's, or the bar's. */
  const list = (form: Form) => {
    const onBar = form === "bar";
    const { items, seen, lit, at } = formOf(form);
    /* the rail's lens is on its row by CSS until the screen is known; the bar's, and its pictures, are
       in shares of the bar until the bar has measured itself */
    const early = onBar ? !measured : railNow === null;
    const lens =
      early && onBar ? { ...asCss(parts[at]), y: 0 } : lensAt(form, at, 0, early, { y, left, w });
    return (
      <ul
        key={form}
        ref={onBar ? barList : railList}
        className={styles.items}
        data-form={form}
        // the bar has measured itself: its pictures and lens are in pixels, and the lens follows a finger
        data-placed={(onBar && measured) || undefined}
        {...(onBar && {
          onPointerDown: down,
          onPointerMove: move,
          onPointerUp: up,
          onPointerCancel: cancel,
        })}
      >
        {/* a faint piece of glass that follows the pointer from row to row (desktop only) */}
        {!onBar && (
          <motion.li
            className={styles.under}
            aria-hidden="true"
            initial={false}
            animate={{ y: hoverY, opacity: rail && hover !== null && hover !== at ? 1 : 0 }}
            transition={still ? STILL : SLIDE}
          />
        )}
        <motion.li
          className={styles.lens}
          // a page the menu has no picture for (Account, on the desktop) lights nothing
          data-off={!items.includes(lit) || undefined}
          style={lens}
          aria-hidden="true"
        />
        {items.map((item, i) => {
          const out = !seen.includes(item);
          const pressed = item === "more" && onBar ? turned : undefined;
          return (
            <motion.li
              key={onBar ? `bar ${item}` : item}
              data-item
              data-mid={(onBar && !turned && i === 2) || undefined}
              data-out={out || undefined}
              aria-hidden={out || undefined}
              initial={false}
              animate={
                onBar
                  ? {
                      ...(measured ? { x: places[i].x, width: places[i].w } : asCss(parts[i])),
                      opacity: out ? 0 : 1,
                    }
                  : undefined
              }
              transition={turning ? { ...TURN, delay: delays[i] } : STILL}
            >
              <motion.button
                type="button"
                className={styles.item}
                aria-current={item === lit && item !== "more" ? "page" : undefined}
                aria-label={LABEL[item]}
                aria-expanded={pressed}
                tabIndex={out ? -1 : undefined}
                whileTap={{ scale: still ? 1 : 0.92 }}
                transition={POP}
                onClick={() => (item === "more" ? turn() : go(item))}
                onPointerEnter={(e) => {
                  setHover(i);
                  setHoverY(e.currentTarget.parentElement?.offsetTop ?? 0);
                }}
              >
                <motion.span
                  className={styles.art}
                  animate={{ scale: item === want ? 1.12 : 1 }}
                  transition={still ? STILL : POP}
                >
                  {item === "account" ? (
                    <span className={styles.mine}>
                      <Me />
                    </span>
                  ) : (
                    <Sticker name={item} />
                  )}
                  {(item === "chat" || (item === "more" && !turned && away.includes("chat"))) && (
                    <Unread />
                  )}
                </motion.span>
                <span className={styles.word} data-word>
                  {onBar ? (ON_BAR[item as StickerName] ?? LABEL[item]) : LABEL[item]}
                </span>
              </motion.button>
            </motion.li>
          );
        })}
      </ul>
    );
  };

  return (
    <motion.nav
      className={styles.nav}
      aria-label="Portal"
      {...hoverRail.navProps}
      transition={still ? STILL : OPEN}
      onPointerLeave={() => {
        hoverRail.navProps.onPointerLeave();
        setHover(null);
      }}
    >
      <RailBrand />
      {formsFor(railNow).map(list)}
      <button
        type="button"
        className={styles.who}
        data-account
        aria-label={`${who}, account`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.face} aria-hidden="true">
          <b>
            <Me />
          </b>
        </span>
        <span className={styles.word}>
          {who}
          <small>{planName}</small>
        </span>
      </button>
    </motion.nav>
  );
}
