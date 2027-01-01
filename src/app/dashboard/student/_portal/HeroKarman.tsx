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
import { RESTING } from "@/components/portal/karman/face";
import { useStill } from "@/lib/painting/useStill";
import { slowLine } from "./slowLine";
import styles from "./heroKarman.module.css";

export const HERO_STILL = "/scenes/hero/karman-still.webp";
export const HERO_FLIGHT = "/scenes/hero/karman-flight.webp";

/** How long the page has the line to itself before the film is asked for. */
export const FILM_AFTER_MS = 3000;

/** Half of the mask, with its eyehole; the other half is this one turned over. */
const HALF =
  "M-46 -36C-34 -45 -13 -45.500 .2 -38.500L.2 -22.500C-7 -14.900 -17 -13.400 -26 -15.400C-33 -16.900 -39 -19.900 -46 -24.400ZM-16.400 -34.600a8.500 9.200 0 1 0 0 18.400a8.500 9.200 0 1 0 0-18.400Z";
const BROW = "M-46 -36C-34 -45 -13 -45.500 .2 -38.500L.2 -36.300C-13 -42.800 -33 -42.300 -46 -33Z";

export function HeroKarman() {
  const pinched = usePinched();
  const still = useStill();
  const [here, setHere] = useState(false);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    // the film is 1.3 MB, six seconds of a slow phone's whole line: it is left out there
    if (!here || still || slowLine()) return;
    let left = false;
    // and it waits everywhere until the page has had its first seconds
    const later = setTimeout(() => {
      // fetched and decoded out of sight, so the still gives way to it without a blink
      const film = new Image();
      film.src = HERO_FLIGHT;
      film.decode().then(
        () => !left && setMoving(true),
        () => {} // it could not be had: he flies on as the still
      );
    }, FILM_AFTER_MS);
    return () => {
      left = true;
      clearTimeout(later);
    };
  }, [here, still]);
  return (
    <span className={styles.karman} data-here={here || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a moving picture, already at its size */}
      <img
        className={styles.body}
        src={moving && !pinched && !still ? HERO_FLIGHT : HERO_STILL}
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
        <Fox size={260} />
        <svg className={styles.over} viewBox="-60 -112 120 128">
          <clipPath id="karman-hero-face">
            <path d={String(RESTING.rim.d)} />
          </clipPath>
          <g clipPath="url(#karman-hero-face)" fillRule="evenodd">
            <path
              d="M-46 -24.400C-39 -19.900 -33 -16.900 -26 -15.400C-17 -13.400 -7 -14.900 0 -23.500C7 -14.900 17 -13.400 26 -15.400C33 -16.900 39 -19.900 46 -24.400L46 -22.400C39 -17.900 33 -14.900 26 -13.400C17 -11.400 7 -12.900 0 -20.500C-7 -12.900 -17 -11.400 -26 -13.400C-33 -14.900 -39 -17.900 -46 -22.400Z"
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
