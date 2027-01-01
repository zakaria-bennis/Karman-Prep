"use client";

// The wardrobe: its own screen inside Rewards (founder, 2026-11-16). The things won from boxes are
// at the left, by the place they are worn; the character is at the right, wearing what is put on.
// Pressing a thing puts it on, or takes it off if it is on. Over the character are the faces of the
// characters: pressing one tries the same things on it, and one that is unlocked can take the current one's
// place. One still locked is grayed out, as on Rewards; a mystery one is left out until it is unlocked. On a phone the character is on top and the things are under it, in a pane that
// scrolls inside itself.
import { motion } from "framer-motion";
import { useState } from "react";
import { ACCESSORIES, Dressed, SLOTS, type Accessory, type Outfit, type Slot } from "./accessories";
// the animals, here before any is drawn (drawnAnimal.tsx)
import "./DressedAnimal";
import { Face, type FaceKind } from "./characters";
import { isUnlocked } from "./characterProgress";
import lib from "./library.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import cast from "./rewardsCast.module.css";
import styles from "./rewardsWardrobe.module.css";
import type { Character } from "./rewardsData";
import { useStill } from "@/lib/painting/useStill";

export default function Wardrobe({
  owned,
  outfit,
  onWear,
  crew,
  me,
  onSwitch,
  onUnlockAll,
}: {
  /** The ids of the things won so far. */
  owned: string[];
  outfit: Outfit;
  onWear: (item: Accessory) => void;
  /** The characters, each with how far along the student is. */
  crew: readonly Character[];
  /** The character with the student now, and how another they have unlocked takes its place. */
  me: FaceKind;
  onSwitch: (face: FaceKind) => void;
  /** Design page only: wins all 100 at once, to look at them. */
  onUnlockAll?: () => void;
}) {
  const still = useStill();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [face, setFace] = useState<FaceKind>(me);
  const tried = crew.find((c) => c.face === face);
  const mine = ACCESSORIES.filter((a) => owned.includes(a.id) && (!slot || a.slot === slot));
  const on = (Object.keys(SLOTS) as Slot[])
    .map((key) => ACCESSORIES.find((a) => a.id === outfit[key]))
    .filter((a): a is Accessory => a !== undefined);

  return (
    <div className={`${lib.library} ${styles.wardrobe}`}>
      <section className={`${lib.glass} ${styles.things}`} aria-label="Things to wear">
        <header>
          <div className={`${lib.filter} ${styles.slots}`} role="group" aria-label="Worn on">
            {([null, ...(Object.keys(SLOTS) as Slot[])] as (Slot | null)[]).map((key) => (
              <button
                key={key ?? "all"}
                type="button"
                aria-pressed={slot === key}
                onClick={() => {
                  setSlot(key);
                }}
              >
                {slot === key && (
                  <motion.span
                    layoutId="wardrobe-slot"
                    className={lib.lens}
                    transition={
                      still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                    }
                  />
                )}
                <span>{key ? SLOTS[key] : "All"}</span>
              </button>
            ))}
          </div>
          <p>
            <b>{mine.length}</b> of {ACCESSORIES.filter((a) => !slot || a.slot === slot).length}
          </p>
        </header>
        {mine.length > 0 ? (
          <ul className={styles.rack}>
            {mine.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={styles.thing}
                  aria-label={item.name}
                  aria-pressed={outfit[item.slot] === item.id}
                  onClick={() => {
                    onWear(item);
                  }}
                >
                  <Dressed face={face} outfit={{ [item.slot]: item.id }} size={56} />
                  {item.name}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.bare}>
            <p>{owned.length ? "Nothing here yet" : "Open a box to win your first one"}</p>
          </div>
        )}
        {onUnlockAll && owned.length < ACCESSORIES.length && (
          <button type="button" className={styles.test} onClick={onUnlockAll}>
            Unlock all {ACCESSORIES.length} for testing
          </button>
        )}
      </section>

      <section className={`${lib.glass} ${styles.fitting}`} aria-label="Character">
        {/* the characters to try things on: pressing one puts the same things on it. A mystery
            character stays out of sight until it has been unlocked. */}
        <div className={styles.faces} role="group" aria-label="Try on">
          {crew
            .filter((c) => !c.mystery || isUnlocked(c))
            .map((c) => (
              <button
                key={c.name}
                type="button"
                aria-pressed={face === c.face}
                aria-label={`Try on ${c.name}${isUnlocked(c) ? "" : ", locked"}`}
                onClick={() => {
                  setFace(c.face);
                }}
              >
                <span className={isUnlocked(c) ? undefined : cast.peek}>
                  <Face kind={c.face} size={34} />
                </span>
              </button>
            ))}
        </div>
        <div className={styles.mirror}>
          <div className={styles.figure}>
            <Dressed face={face} outfit={outfit} size={168} />
          </div>
          {/* the one tried on: it can take the place of the current one once it is unlocked; until then, how.
              The line keeps its height. */}
          <div className={styles.who}>
            {face === me ? (
              <p>Current</p>
            ) : tried && isUnlocked(tried) ? (
              <button type="button" className={kit.quiet} onClick={() => onSwitch(face)}>
                Switch to {tried.name}
              </button>
            ) : (
              tried && <p>{tried.challenge}</p>
            )}
          </div>
          {/* what is on now: pressing one takes it off. The line keeps its height when empty. */}
          <ul className={styles.on} aria-label="Wearing">
            {on.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-label={`Take off ${item.name}`}
                  onClick={() => {
                    onWear(item);
                  }}
                >
                  {item.name}
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M7 7l10 10M17 7L7 17" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
