"use client";

// Rewards (2026-11-16), built from what the founder has settled and marked where it is a guess
// (rewardsData.ts says which is which).
//   Skill cards  how many stand at each metal, the best ones small, and a button that opens every card on
//                the whole screen in 3D (RewardsCards.tsx, cards/SkillCards.tsx).
//   Coins        what the student holds, the multiplier their
//                challenge-question streak has earned (a quarter more each day, up to 5x), and where
//                this week's coins came from.
//   The box      the mystery box, opened for coins: it holds one of 100 things to wear, a new
//                one by chance every time (RewardsBox.tsx, accessories.tsx). A real student's is
//                picked and kept on the server. Once all 100 are won, no more can be opened.
//                The wardrobe, opened from the box, is a screen of its own (Wardrobe.tsx).
//   Records      little things worth knowing (lifetime coins, best day and so on), under Coins.
//   Passes       things of real use: keeping a streak through a missed day, and a second chance
//                after a miss inside a skill set (bought here ahead of time, used there). A streak
//                saver may be bought once in its own stretch of time, and up to three kept.
//   Glass        tints of the quiz's frosted glass, under the passes: owned ones are picked in a
//                tap, the others bought for coins (RewardsGlass.tsx).
//   Characters   the 16, each with its own name under its square and a little story, each unlocked
//                by its own challenge. One still locked shows its face grayed out, with a ring round
//                its square for how far along it is; the three hardest are black shapes named "???".
//                The card above the faces tells the pressed one's story and how to unlock it.
// With room, the three pieces stand side by side on one screen. On a phone each is a page of its own,
// The coins held are a counter at the top right of the page, which stays in sight as it scrolls.
// Coins are spent only here: they appear nowhere else in the portal (founder, 2026-11-07).
// Themes are tints of the quiz's glass (his word, 2026-11-17). Skins are off the page.
import { motion } from "framer-motion";
import { useSureTap } from "./useSureTap";
import kit from "@/components/portal-kit/kit.module.css";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Face, type FaceKind } from "./characters";
import { panel } from "./panels";
import lib from "./library.module.css";
import { useKeptPart } from "./useKeptPart";
import { useTabBack } from "./useTabBack";
import styles from "./rewards.module.css";
import cast from "./rewardsCast.module.css";
import { ACCESSORIES, Dressed, type Accessory, type Outfit } from "./accessories";
// the animals, here before any is drawn (drawnAnimal.tsx)
import "./DressedAnimal";
import type { Trail } from "./MistakeLog";
import type { Found } from "./skillLink";
import { useBackSteps } from "./backSteps";
import { getEquipped, setEquipped, useEquipped } from "./equipped";
import SkillCards from "./cards/SkillCards";
import { RewardsCards } from "./RewardsCards";
import { useTabHome } from "./tabHome";
import MysteryBox, { Coin } from "./RewardsBox";
import RewardsGlass from "./RewardsGlass";
import { EarnCoins } from "./EarnCoins";
import { PassIcon } from "./RewardsPassIcon";
import Wardrobe from "./Wardrobe";
import {
  BOX_PRICE,
  CHARACTERS,
  DAYS_TO_TOP,
  EARNED,
  PASSES,
  RECORDS,
  COINS,
  UNSURE,
  multiplierFor,
  type Pass,
} from "./rewardsData";
import { useBestStreak, usePortalData, useStreak } from "./portalData";
import { crewOf, isUnlocked } from "./characterProgress";
import {
  actionBuyPass,
  actionHeld,
  actionOpenBox,
  actionSwitchCharacter,
  actionWear,
  type SpendResult,
} from "@/lib/portal/reward-actions";
import { randomPrize } from "@/lib/portal/box-prize";
import { boughtKey, daysToNext, waitWords } from "@/lib/portal/pass-wait";
import { MULTIPLIER_CAP, MULTIPLIER_STEP } from "@/lib/coins/multiplier";
import { useStill } from "@/lib/painting/useStill";
import { giveBack, heldNow, keepHeld, type Held } from "./rewardsHeld";
import { NOT_SAVED } from "./saveMark";
import { say } from "./say";
import { MORE_PANES, useRoom } from "./useRoom";

const sendOutfit = (outfit: Outfit) =>
  actionWear({ outfit: outfit as Record<string, string> })
    .then((r) => r.ok)
    .catch(() => false);
/** Sends what the character has on to be kept, and once more by itself when that fails. */
const keepOutfit = async (outfit: Outfit) => {
  if (await sendOutfit(outfit)) return true;
  await new Promise((again) => setTimeout(again, OUTFIT_AGAIN_MS));
  // something else was put on since: that is sent by itself
  if (getEquipped().outfit !== outfit) return true;
  return sendOutfit(outfit);
};
const OUTFIT_AGAIN_MS = 2500;
export const OUTFIT_NOT_SAVED = "That outfit wasn't saved. Put it on again in the Wardrobe.";

const PAGES = ["Cards", "Box", "Coins", "Passes", "Characters"] as const;
const count = (n: number) => n.toLocaleString("en-US");
const times = (n: number) => `${n}x`;
const cheapest = PASSES.reduce((a, b) => (b.price < a.price ? b : a));

export default function Rewards({
  rail: computer,
  onTrail,
  onSkill,
}: {
  /** the desktop rail; null until the screen is known (panels.ts) */
  rail: boolean | null;
  /** Tells the page what its title and way back should say while the wardrobe is open. */
  onTrail: (trail: Trail | null) => void;
  /** Opens a skill's own page in the Library. */
  onSkill: (found: Found) => void;
}) {
  const room = useRoom(MORE_PANES);
  /** Every piece on one page; null until the screen is known. A wide iPad has the room a computer has. */
  const rail = computer === null ? null : computer || room === true;
  const still = useStill();
  const [page, setPage] = useKeptPart("rewards", PAGES);
  /* every skill card on the whole screen (""), or one of them brought close (its skill) */
  const [cards, setCards] = useState<string | null>(null);
  useTabHome("rewards", () => setCards(null));
  /* a signed-in student's own coins, things and passes, saved as they change */
  const data = usePortalData();
  const real = data?.rewards ?? null;
  /** The character with the student now. */
  const { face: me } = useEquipped();
  // a signed-in student's own progress toward each character; the design page keeps its stand-ins
  const crew = useMemo(() => (data ? crewOf(data, me) : CHARACTERS), [data, me]);
  // what they hold now: the tab is taken down when another opens, so it is kept (rewardsHeld.ts)
  const [start] = useState(() => (real ? heldNow(real) : null));
  const [coins, setCoins] = useState(start?.coins ?? COINS);
  // read again after an activity that paid some
  const [read, setRead] = useState(real?.coins);
  if (real && real.coins !== read) {
    setRead(real.coins);
    setCoins(real.coins);
  }
  // once the page has scrolled, the counter draws back: smaller, off its glass (rewards.module.css)
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const read = () => setScrolled(window.scrollY > 24);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);
  /** The things to wear that have been won from boxes, by id, newest last. */
  const [owned, setOwned] = useState<string[]>(start?.owned ?? []);
  /** What the fox has on: one thing, or none, in each place. */
  const [outfit, setOutfit] = useState<Outfit>(() => getEquipped().outfit);
  // other pages show the character in the same things, and a real student's is kept
  const dressed = useRef(false);
  /** What the character has on as the account knows it. */
  const savedOutfit = useRef(outfit);
  /** A change of outfit that has not been sent to be kept yet. */
  const unkept = useRef<Outfit | null>(null);
  useEffect(() => {
    setEquipped({ outfit });
    if (!real) return;
    if (!dressed.current) {
      dressed.current = true;
      return;
    }
    unkept.current = outfit;
    const wait = window.setTimeout(() => {
      unkept.current = null;
      void keepOutfit(outfit).then((ok) => {
        if (ok) {
          savedOutfit.current = outfit;
          return;
        }
        say(OUTFIT_NOT_SAVED);
        if (getEquipped().outfit !== outfit) return;
        // back to what is kept, so putting it on in the Wardrobe is the same press as the first time
        dressed.current = false;
        setOutfit(savedOutfit.current);
      });
    }, 600);
    return () => window.clearTimeout(wait);
  }, [outfit, real]);
  // leaving Rewards inside that wait (another tab of the portal) still keeps what was put on: the
  // wait was once simply dropped, and the thing was off again at the next visit
  useEffect(
    () => () => {
      if (unkept.current) void keepOutfit(unkept.current).then((ok) => ok || say(OUTFIT_NOT_SAVED));
    },
    []
  );
  /** Another character they have unlocked comes along instead: shown at once, put back if it is not kept. */
  const kept = useRef(me);
  const switchTo = (face: FaceKind) => {
    setEquipped({ face });
    if (!real) return;
    void actionSwitchCharacter({ face })
      .then((r) => r.ok)
      .catch(() => false)
      .then((ok) => {
        if (ok) {
          kept.current = face;
          return;
        }
        // one more may have been picked while this was on its way: that one stays
        if (getEquipped().face === face) setEquipped({ face: kept.current });
        say(NOT_SAVED);
      });
  };
  /** How many of each pass are held, and when the last was bought (pass-wait.ts). */
  const [held, setHeld] = useState<Record<string, number>>(start?.passes ?? {});
  useEffect(() => {
    if (real) keepHeld(real, { coins, owned, passes: held });
  }, [real, coins, owned, held]);
  /** Shows what the student holds, and keeps it even when Rewards has been left since. */
  const hold = (now: Partial<Held>) => {
    if (real) keepHeld(real, now);
    if (now.coins !== undefined) setCoins(now.coins);
    if (now.owned) setOwned(now.owned);
    if (now.passes) setHeld(now.passes);
  };
  /** The answer to a spend was lost, so nobody here knows whether it went through: says so, and
   *  reads again what the student holds. */
  const recheck = () => {
    say(UNSURE);
    catchUp();
  };
  const catchUp = () => {
    if (!real) return;
    void actionHeld()
      .then((now) => {
        if (now.ok) hold({ coins: now.coins, owned: now.owned, passes: now.passes });
      })
      .catch(() => {});
  };
  /** A real spend: shown at once, put back if the server refuses it. */
  const spendReal = (go: () => Promise<SpendResult>, undo: () => void) =>
    void go()
      .then((r) => {
        if (r.ok) return hold({ coins: r.coins, ...(r.owned && { owned: r.owned }) });
        undo();
        if (r.unsure) return recheck();
        // something was bought in another tab: catch up with what the student really has
        catchUp();
        say(r.error);
      })
      .catch(() => {
        undo();
        recheck();
      });
  // back from another tab, where coins may have been spent or won
  useTabBack(catchUp);
  const [wardrobe, setWardrobe] = useState(false);
  // the wardrobe, the cards and a card brought close are steps of the browser's Back too: Back, or a swipe on a phone,
  // leaves each for what was under it
  useBackSteps({
    owner: "rewards",
    on: true,
    open: wardrobe ? ["wardrobe"] : cards === null ? [] : cards ? ["cards", cards] : ["cards"],
    show: ([open, skill]) => {
      setWardrobe(open === "wardrobe");
      setCards(open === "cards" ? (skill ?? "") : null);
    },
  });
  // the wardrobe is a screen of its own: the page's title names it and its back pill leaves it
  useEffect(() => {
    onTrail(wardrobe ? { name: "Wardrobe", back: "Rewards", go: () => setWardrobe(false) } : null);
    return () => onTrail(null);
  }, [wardrobe, onTrail]);
  useEffect(() => {
    if (!wardrobe) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setWardrobe(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [wardrobe]);
  // it opens on the one that is with them now
  const [picked, setPicked] = useState(() =>
    Math.max(
      0,
      CHARACTERS.findIndex((c) => c.face === getEquipped().face)
    )
  );
  const show = (name: (typeof PAGES)[number]) => rail !== false || page === name;
  const on = (...names: (typeof PAGES)[number][]) => panel(names.includes(page));

  const streak = useStreak();
  const best = useBestStreak();
  // a signed-in student's is the one their coins are paid with (src/lib/coins: +0.1 a right
  // challenge answer, +0.05 a wrong one, up to x3); the design page keeps its stand-in climb
  const paid = real?.multiplier ?? null;
  const multiplier = paid ? paid.now : multiplierFor(streak);
  const steps = paid ? Math.round((MULTIPLIER_CAP - 1) / MULTIPLIER_STEP.right) : DAYS_TO_TOP;
  const climbed = paid ? Math.round((paid.now - 1) / MULTIPLIER_STEP.right) : streak;
  const top = paid ? MULTIPLIER_CAP : 5;
  const tomorrow = paid
    ? Math.min(MULTIPLIER_CAP, Math.round((paid.now + 2 * MULTIPLIER_STEP.right) * 100) / 100)
    : multiplierFor(streak + 1);
  const sure = useSureTap<string>();
  const buy = (pass: Pass) => {
    setCoins(coins - pass.price);
    setHeld({
      ...held,
      [pass.name]: (held[pass.name] ?? 0) + 1,
      ...(pass.everyDays && { [boughtKey(pass.name)]: Date.now() }),
    });
    if (real)
      spendReal(
        () => actionBuyPass({ name: pass.name }),
        () => hold({ coins, passes: held })
      );
  };
  const thing = (id: string | null) => ACCESSORIES.find((a) => a.id === id) ?? null;
  /** Opens a box: the price is taken at once, and the prize is a thing not yet won, by chance. A
   *  real student's is picked and kept on the server, and only then shown; when the server refuses,
   *  the coins are put back, the reason is said, and no prize is shown. The design page, where
   *  nothing is saved, picks its own. */
  const openBox = async (): Promise<Accessory | null> => {
    if (!real) {
      const prize = thing(randomPrize(owned, Math.random, ACCESSORIES.length));
      if (!prize) return null;
      setCoins((c) => c - BOX_PRICE);
      setOwned((o) => [...o, prize.id]);
      return prize;
    }
    setCoins((c) => c - BOX_PRICE);
    const r = await actionOpenBox().catch(() => null);
    if (!r?.ok) {
      setCoins((c) => c + BOX_PRICE);
      giveBack(real, BOX_PRICE);
      if (!r || r.unsure) {
        recheck();
        return null;
      }
      // every box is opened, in another tab: catch up with what the student really has
      if (r.owned) hold({ owned: r.owned });
      say(r.error);
      return null;
    }
    hold({ coins: r.coins, owned: r.owned });
    return thing(r.prizeId);
  };
  /** Puts a thing on, or takes it off if it is already on. */
  const wear = (item: Accessory) =>
    setOutfit({ ...outfit, [item.slot]: outfit[item.slot] === item.id ? undefined : item.id });
  const unlocked = crew.filter(isUnlocked).length;
  const chosen = crew[picked];
  const has = isUnlocked(chosen);
  const hidden = chosen.mystery && !has;

  if (cards !== null)
    return (
      <SkillCards
        close={cards || null}
        onClose={(skill) => setCards(skill ?? "")}
        onSkill={(section, skill, domain) => onSkill({ section, skill, domain })}
        onBack={() => setCards(null)}
      />
    );
  if (wardrobe)
    return (
      <Wardrobe
        owned={owned}
        outfit={outfit}
        onWear={wear}
        crew={crew}
        me={me}
        onSwitch={switchTo}
        onUnlockAll={
          real
            ? undefined
            : () => {
                setOwned(ACCESSORIES.map((a) => a.id));
              }
        }
      />
    );
  return (
    <div className={`${lib.library} ${styles.rewards}`}>
      {/* the coins held, in the one place they are counted: a counter at the top right of the page,
          on the line of the page's name, which stays in sight while the page scrolls so the
          student sees what they hold as they choose what to buy. Scrolled, it is smaller and has
          no glass, so it covers less of what they are reading (founder, 2026-12-18) */}
      <p className={styles.purse} data-scrolled={scrolled || undefined} aria-label="Coins held">
        <Coin size={22} />
        <b>{count(coins)}</b>
        <span className="sr-only"> coins</span>
      </p>
      {rail !== true && (
        <>
          <div
            className={`${lib.pager} ${styles.tabs} ${lib.onPhone}`}
            role="group"
            aria-label="Page"
          >
            {PAGES.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={page === name}
                onClick={() => {
                  setPage(name);
                }}
              >
                {page === name && (
                  <motion.span
                    layoutId="rewards-pager"
                    className={lib.lens}
                    transition={
                      still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                    }
                  />
                )}
                <span>{name}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {show("Cards") && (
        <div className={lib.panel} {...on("Cards")}>
          <RewardsCards onOpen={(skill) => setCards(skill ?? "")} />
        </div>
      )}

      {show("Coins") && (
        <div className={styles.left} {...on("Coins")}>
          <section className={`${lib.glass} ${styles.coins}`} aria-label="Coins">
            <h2>Coins</h2>

            <div className={styles.part}>
              <p className={styles.figure}>
                <b>{times(multiplier)}</b> multiplier
              </p>
              {/* the climb to the top, a step for each 0.1 (each day in a row on the design page) */}
              <div
                className={styles.climb}
                role="img"
                aria-label={`${climbed} of ${steps} steps toward ${top}x`}
              >
                {Array.from({ length: steps }, (_, i) => (
                  <i key={i} data-on={i < climbed || undefined} />
                ))}
              </div>
              <p className={styles.steps}>
                {paid
                  ? `Each right challenge answer adds ${times(MULTIPLIER_STEP.right)}, a wrong one ${times(MULTIPLIER_STEP.wrong)}, up to ${times(top)}`
                  : `Each day in a row adds a step, up to ${times(top)}`}
              </p>
              <p className={styles.ends}>
                <span>
                  <b>{streak}</b> day streak
                </span>
                <span>
                  {multiplier < top
                    ? `${paid ? "Up to " : ""}${times(tomorrow)} tomorrow`
                    : "At the top"}
                </span>
              </p>
            </div>

            <div className={styles.part}>
              <h3>This week</h3>
              {real && real.week.length === 0 && (
                <p className={styles.ends}>None yet. Finish a Daily 10 to earn coins.</p>
              )}
              <ul className={styles.earned}>
                {(real?.week ?? EARNED).map((row) => (
                  <li key={row.name}>
                    <span>{row.name}</span>
                    <b>+{count(row.coins)}</b>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          {/* little things worth knowing, which also balance the page against the characters */}
          <section className={`${lib.glass} ${styles.records}`} aria-label="Records">
            <h2>Records</h2>
            <dl>
              {(real
                ? [
                    { name: "Lifetime coins", value: real.lifetime.toLocaleString("en-US") },
                    { name: "Earned today", value: real.today.toLocaleString("en-US") },
                    { name: "Best day", value: real.bestDay.toLocaleString("en-US") },
                    { name: "Boxes opened", value: String(owned.length) },
                    { name: "Longest streak", value: `${best} ${best === 1 ? "day" : "days"}` },
                    { name: "Top multiplier", value: times(real.multiplier.top) },
                  ]
                : RECORDS
              ).map((record) => (
                <div key={record.name}>
                  <dd>{record.value}</dd>
                  <dt>{record.name}</dt>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}

      {(show("Box") || show("Passes")) && (
        <section
          className={`${lib.glass} ${styles.middle}`}
          aria-label="Mystery box and passes"
          {...on("Box", "Passes")}
        >
          {show("Box") && (
            <div className={lib.panel} {...on("Box")}>
              <MysteryBox
                all={ACCESSORIES.length}
                coins={coins}
                outfit={outfit}
                owned={owned.length}
                left={ACCESSORIES.length - owned.length}
                onOpen={openBox}
                onWear={(prize) => setOutfit({ ...outfit, [prize.slot]: prize.id })}
                onWardrobe={() => {
                  setWardrobe(true);
                }}
              />
            </div>
          )}
          {show("Passes") && (
            <div className={styles.passes} {...on("Passes")}>
              <h3>Passes</h3>
              <ul>
                {PASSES.map((pass) => {
                  const mine = held[pass.name] ?? 0;
                  const wait = pass.everyDays
                    ? daysToNext(pass.name, pass.everyDays, held, Date.now())
                    : 0;
                  const full = !!pass.bank && mine >= pass.bank;
                  return (
                    <li key={pass.name} className={styles.pass}>
                      <PassIcon kind={pass.icon} />
                      <div>
                        <b>{pass.name}</b>
                        <span>{pass.does}</span>
                      </div>
                      <div className={styles.buy}>
                        {/* once one is bought, the next waits for the pass's own stretch of time;
                            up to three can be kept */}
                        <button
                          type="button"
                          className={styles.price}
                          data-now
                          disabled={wait > 0 || full || coins < pass.price}
                          aria-label={`${sure.asked === pass.name ? "Press again to buy" : "Buy"} ${pass.name} for ${pass.price} coins`}
                          onClick={() => sure.tap(pass.name, () => buy(pass))}
                          onBlur={sure.drop}
                        >
                          {sure.asked === pass.name ? (
                            "Tap to buy"
                          ) : (
                            <>
                              <Coin size={20} />
                              {count(pass.price)}
                            </>
                          )}
                        </button>
                        <small>{wait > 0 ? `Next ${waitWords(wait)}` : pass.limit}</small>
                        <small>
                          {mine > 0
                            ? `You have ${mine}${pass.bank ? ` of ${pass.bank}` : ""}`
                            : pass.bank
                              ? `Keep up to ${pass.bank}`
                              : "Buy any number"}
                        </small>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {/* on a phone the passes are a page of their own, away from the box and its button */}
              {!show("Box") && coins < cheapest.price && (
                <div className={styles.short}>
                  <p className={styles.note}>
                    {count(cheapest.price - coins)} more{" "}
                    {cheapest.price - coins === 1 ? "coin" : "coins"} to buy a {cheapest.name}
                  </p>
                  <EarnCoins />
                </div>
              )}
            </div>
          )}
          {show("Passes") && (
            <div className={lib.panel} {...on("Passes")}>
              <RewardsGlass
                coins={coins}
                onCoins={(now) => hold({ coins: now })}
                onUnsure={recheck}
                onRefused={catchUp}
                passes={held}
                real={!!real}
              />
            </div>
          )}
        </section>
      )}

      {show("Characters") && (
        <section
          className={`${lib.glass} ${styles.cast} ${cast.cast}`}
          aria-label="Characters"
          {...on("Characters")}
        >
          <header>
            <h2>Characters</h2>
            <p>
              <b>{unlocked}</b> of {CHARACTERS.length}
            </p>
          </header>
          {/* who the pressed one is, its story, and how it is unlocked, above the faces. Its height
              is fixed, so pressing moves nothing. A mystery keeps its name and story to itself. */}
          <div className={cast.card} aria-live="polite">
            <div>
              <h3>
                {hidden ? (
                  "???"
                ) : (
                  <>
                    {chosen.name} <small>{chosen.kind}</small>
                  </>
                )}
              </h3>
              <p className={cast.far}>
                {chosen.face === me ? (
                  "Current"
                ) : has ? (
                  "Unlocked"
                ) : (
                  <>
                    <b>{count(chosen.done)}</b> of {count(chosen.of)}
                  </>
                )}
              </p>
            </div>
            <p className={cast.story}>{hidden ? "A mystery until it is yours." : chosen.story}</p>
            {has && chosen.face !== me ? (
              <button type="button" className={kit.quiet} onClick={() => switchTo(chosen.face)}>
                Switch to {chosen.name}
              </button>
            ) : (
              // earned already: its goal would read as still to do
              !has && <p className={cast.how}>{chosen.challenge}</p>
            )}
          </div>
          <div className={cast.grid} role="group" aria-label="Characters">
            {crew.map((c, i) => {
              const mine = isUnlocked(c);
              const secret = c.mystery && !mine;
              return (
                <button
                  key={c.name}
                  type="button"
                  className={cast.cell}
                  aria-pressed={picked === i}
                  aria-label={
                    secret
                      ? "A mystery character, locked"
                      : `${c.name}, ${c.face === me ? "current" : mine ? "unlocked" : "locked"}`
                  }
                  onClick={() => {
                    setPicked(i);
                  }}
                >
                  {/* the square: how far along a locked one is runs round it as a ring set into
                      its edge */}
                  <span
                    className={cast.face}
                    data-mine={mine || undefined}
                    data-now={c.face === me || undefined}
                    style={{ "--far": Math.round((c.done / c.of) * 100) } as CSSProperties}
                  >
                    {c.face === me ? (
                      <Dressed face={c.face} outfit={outfit} size={44} />
                    ) : (
                      // one still to unlock is seen grayed out; the three hardest are black shapes
                      <span className={mine ? undefined : secret ? cast.shade : cast.peek}>
                        <Face kind={c.face} size={44} />
                      </span>
                    )}
                  </span>
                  <span className={cast.named}>{secret ? "???" : c.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
