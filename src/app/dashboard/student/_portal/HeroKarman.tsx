"use client";

// Karman as a superhero, flying (founder, 2026-12-23). Two layers:
//   - his body, suit, cape and tail: a moving picture drawn from one modelled body and a cape of
//     simulated cloth (scripts/design/karman-hero), so the clothes are cut from the body itself and
//     cannot clip. The first moment of it is a small still, shown until the moving one has arrived.
//   - his face: the site's own Karman (components/portal/Fox.tsx), laid on top untouched, with a mask
//     cut to the edge of his face. He must always be the same fox, so the face is never redrawn.
// He is not shown before his body is there: a head alone in the sky would be worse than no one.
import { useEffect, useState } from "react";
import { usePinched } from "@/components/learn/quiz-shell/use-pinched";
import { Fox } from "@/components/portal/Fox";
import { calm } from "./homeworkMotion";
import styles from "./heroKarman.module.css";

export const HERO_STILL = "/scenes/hero/karman-still.webp";
export const HERO_FLIGHT = "/scenes/hero/karman-flight.webp";

const FACE = "M-40 -32L0 -58L40 -32L30 0L0 8L-30 0Z";
/** Half of the mask, with its eyehole; the other half is this one turned over. */
const HALF =
  "M-46 -36C-34 -45 -13 -45.500 .2 -38.500L.2 -24.500C-7 -17.500 -17 -16 -26 -18C-33 -19.500 -39 -22.500 -46 -27ZM-15 -36.200a7.600 8.200 0 1 0 0 16.400a7.600 8.200 0 1 0 0-16.400Z";
const BROW = "M-46 -36C-34 -45 -13 -45.500 .2 -38.500L.2 -36.300C-13 -42.800 -33 -42.300 -46 -33Z";

export function HeroKarman() {
  const pinched = usePinched();
  const [here, setHere] = useState(false);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (!here || calm()) return;
    // fetched and decoded out of sight, so the still gives way to it without a blink
    let left = false;
    const film = new Image();
    film.src = HERO_FLIGHT;
    film.decode().then(
      () => !left && setMoving(true),
      () => {} // it could not be had: he flies on as the still
    );
    return () => {
      left = true;
    };
  }, [here]);
  return (
    <span className={styles.karman} data-here={here || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a moving picture, already at its size */}
      <img
        className={styles.body}
        src={moving && !pinched ? HERO_FLIGHT : HERO_STILL}
        alt=""
        width={720}
        height={574}
        draggable={false}
        // it may have arrived before this code did
        ref={(img) => {
          if (img?.complete && img.naturalWidth) setHere(true);
        }}
        onLoad={() => setHere(true)}
      />
      <span className={styles.head}>
        {/* the roots of his ears, behind his head: on the sky, the mark's gap there reads as a cut */}
        <svg className={styles.over} viewBox="-60 -112 120 128">
          <path
            d="M-30.200 -44L-10 -57.600L-6 -54.100L-6 -51L-28 -37L-29.600 -38.700ZM30.200 -44L10 -57.600L6 -54.100L6 -51L28 -37L29.600 -38.700Z"
            fill="#E89A2C"
          />
        </svg>
        <Fox size={260} />
        <svg className={styles.over} viewBox="-60 -112 120 128">
          <clipPath id="karman-hero-face">
            <path d={FACE} />
          </clipPath>
          <g clipPath="url(#karman-hero-face)" fillRule="evenodd">
            <path
              d="M-46 -27C-39 -22.500 -33 -19.500 -26 -18C-17 -16 -7 -17.500 0 -26C7 -17.500 17 -16 26 -18C33 -19.500 39 -22.500 46 -27L46 -25C39 -20.500 33 -17.500 26 -16C17 -14 7 -15.500 0 -22.500C-7 -15.500 -17 -14 -26 -16C-33 -17.500 -39 -20.500 -46 -25Z"
              data-shade
            />
            <path d={HALF} data-near />
            <path d={BROW} data-light />
            <g transform="scale(-1 1)">
              <path d={HALF} data-far />
              <path d={BROW} data-near />
            </g>
          </g>
        </svg>
      </span>
    </span>
  );
}
