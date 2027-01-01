"use client";
// The first time a student's one free missed day of the week is used (founder, 2026-12-23): the screen goes dark, their
// streak has burned down to its ember, and their own character leaves its circle, leans over it and blows it back into a
// flame. It is the only light, on the face, the ground and, as it grows, the page behind. Then the words: the streak is
// safe, and one missed day a week is okay. Shown once an account. There is never a second one of the character on
// screen: its circle stands empty till it goes back (Homework.tsx hides it, and the exam's).
//
// A tap hurries it on. It comes up only once its pictures are here, so a slow connection never shows a dark screen;
// with motion turned off it opens on the flame and the words.
import { useEffect, useRef, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { strained } from "@/lib/flight/strain";
import { useStill } from "@/lib/painting/useStill";
import { Dressed } from "../accessories";
// the animals, here before any is drawn (drawnAnimal.tsx)
import "../DressedAnimal";
import { useEquipped } from "../equipped";
import { sure } from "../sure";
import { CATCHES, SAFE, fuelAt, glowAt, ramp } from "./freeDayTime";
import {
  drawSparks,
  faceAt,
  paintGround,
  poseAt,
  sparksOf,
  stageOf,
  type Stage,
} from "./freeDayScene";
import film from "./relight.json";
import styles from "./freeDay.module.css";

/** The longest it waits for its pictures: past this the student is already busy, and it waits for another visit. */
const PATIENCE = 8000;
/** The fire's own canvas, in its pictures' dots: room round the flame for the sparks. */
const ROOM = { width: 460, height: 470, foot: 400 };
/** How long the flame and the character take to go home, in seconds. */
const HOME = 0.72;
/** The longest a press waits for that: past it, it acts, however few pictures came. */
const LEAVES_MS = 850;

const sheet = async (n: number) => {
  const image = new Image();
  image.src = `/images/streak/relight-${n}.webp`;
  await image.decode();
  return image;
};
const late = () => new Promise<null>((done) => setTimeout(() => done(null), PATIENCE));

/** The fire at a second: before it catches, the coal alone at the two heats round its own; after, the flame. */
function drawFire(g: CanvasRenderingContext2D, sheets: readonly HTMLImageElement[], t: number) {
  const cell = (n: number, alpha = 1) => {
    const per = film.columns * film.rows,
      at = n % per;
    g.globalAlpha = alpha;
    g.drawImage(
      sheets[Math.floor(n / per)],
      (at % film.columns) * film.width,
      Math.floor(at / film.columns) * film.height,
      film.width,
      film.height,
      -film.width / 2,
      -film.foot,
      film.width,
      film.height
    );
    g.globalAlpha = 1;
  };
  if (t < CATCHES) {
    const heat = glowAt(t),
      last = film.heats.length - 1;
    let i = 0;
    while (i < last - 1 && heat > film.heats[i + 1]) i++;
    cell(i);
    const more = (heat - film.heats[i]) / (film.heats[i + 1] - film.heats[i]);
    if (more > 0.01) cell(i + 1, Math.min(1, more));
    return;
  }
  const n = Math.floor((t - CATCHES) * film.fps),
    loop = film.pictures - film.rise;
  cell(film.heats.length + (n < film.pictures ? n : film.rise + ((n - film.rise) % loop)));
}

type Box = { left: number; top: number; width: number; height: number };
const boxOf = (selector: string): Box | null => {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return box && box.width > 0 ? box : null;
};

export function FreeDay({
  missed,
  circle,
  flame,
  busy,
  onShown,
  onClosed,
  onStart,
}: {
  /** The missed day's name: "Tuesday". */
  missed: string;
  /** Where the character's circle and the streak's flame are on the page (CSS selectors): they come from there, and go
   *  back there. */
  circle: string;
  flame: string;
  /** Whether something else has opened over the page while the pictures loaded. */
  busy: () => boolean;
  /** It is on screen: the circle empties, and it is not shown again. */
  onShown: () => void;
  onClosed: () => void;
  /** Starts the Daily 10, when it is still to do. */
  onStart?: () => void;
}) {
  const still = useStill();
  const { face, outfit } = useEquipped();
  const [sheets, setSheets] = useState<HTMLImageElement[] | null>(null);
  const [safe, setSafe] = useState(false);
  const [going, setGoing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const news = useRef<HTMLHeadingElement>(null);
  /** The moment's clock, and once they leave, how long ago and what for. */
  const clock = useRef({ t: 0, hurry: false, left: -1, then: onClosed });
  /** What to call once its pictures have come, as the page stands then. */
  const tell = useRef({ busy, onShown, onClosed });
  useEffect(() => {
    tell.current = { busy, onShown, onClosed };
  });

  useEffect(() => {
    let live = true;
    Promise.race([Promise.all(Array.from({ length: film.sheets }, (_, i) => sheet(i + 1))), late()])
      .catch(() => null)
      .then((got) => {
        if (!live) return;
        if (!got || tell.current.busy()) return tell.current.onClosed();
        setSheets(got);
        tell.current.onShown();
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const root = dialog.current;
    if (!root || !sheets) return;
    if (!root.open) root.showModal?.();
    const part = <T extends HTMLElement>(name: string) =>
      root.querySelector<T>(`[data-part="${name}"]`)!;
    const dark = part("dark"),
      page = part("page"),
      halo = part("halo"),
      head = part("head"),
      dim = part("dim"),
      lit = part("lit"),
      fire = part("fire"),
      canvas = part<HTMLCanvasElement>("flame"),
      ground = part<HTMLCanvasElement>("ground");
    const g = canvas.getContext("2d");
    const sparks = sparksOf();
    const now = clock.current;
    let stage: Stage,
      from = boxOf(circle),
      frame = 0,
      last = 0,
      sharp = 1;
    const measure = () => {
      stage = stageOf(root.clientWidth, root.clientHeight);
      sharp = Math.min(2, window.devicePixelRatio || 1) * stage.scale;
      canvas.width = Math.round(ROOM.width * sharp);
      canvas.height = Math.round(ROOM.height * sharp);
      canvas.style.width = `${ROOM.width * stage.scale}px`;
      canvas.style.height = `${ROOM.height * stage.scale}px`;
      root.style.setProperty("--x", `${stage.x}px`);
      root.style.setProperty("--y", `${stage.y}px`);
      root.style.setProperty("--face", `${stage.face}px`);
      root.style.setProperty("--fire", String(stage.scale));
      paintGround(ground, root.clientWidth, root.clientHeight, stage);
      from = boxOf(circle);
    };
    const draw = () => {
      const { t } = now,
        gone = now.left < 0 ? 0 : Math.min(1, now.left / HOME),
        home = ramp(gone, 0, 1),
        night = ramp(t, 0, 0.55) * (1 - ramp(gone, 0.15, 0.85)),
        flicker =
          0.93 + 0.05 * Math.sin(t * 23) + 0.04 * Math.sin(t * 37 + 2) + 0.03 * Math.sin(t * 11),
        light = Math.min(1, (0.3 * glowAt(t) ** 2.2 + 1.05 * fuelAt(t)) * (still ? 1 : flicker));
      // the page: black but for what the fire reaches, which grows with it
      page.style.opacity = String(night);
      root.style.setProperty("--night", night.toFixed(3));
      dark.style.opacity = String(night * (1 - 0.8 * light * ramp(t, 1.4, 2)));
      ground.style.opacity = String(night * light * 0.95);
      halo.style.opacity = String(Math.min(1, light * 0.8) * (1 - home) * ramp(t, 0.05, 0.4));
      // the character: out of its circle, over the fire, and home again
      const pose = poseAt(t, stage),
        out = from ? (still ? 1 : ramp(t, 0.05, 0.85)) * (1 - home) : 1,
        small = from ? from.width / stage.face : 1,
        size = small + (1 - small) * out,
        hop = Math.sin(Math.PI * out) * -46;
      const left = from ? from.left + (pose.left - from.left) * out : pose.left,
        top = from ? from.top + (pose.top - from.top) * out + hop : pose.top;
      head.style.opacity = String(from ? 1 : ramp(t, 0.25, 0.5) * (1 - home));
      head.style.transform = `translate(${left}px, ${top}px) scale(${size * (1 + (pose.wide - 1) * out)}, ${size * (1 + (pose.tall - 1) * out)}) rotate(${pose.turn * out}deg)`;
      dim.style.filter = `brightness(${1 - 0.84 * night})`;
      lit.style.opacity = String(Math.min(1, light * 0.95) * night);
      faceAt(dim, t, 1 - home);
      faceAt(lit, t, 1 - home);
      // the fire, then the flame's flight to its corner
      const nest = gone > 0 ? boxOf(flame) : null;
      let x = stage.x,
        y = stage.y,
        k = 1;
      if (nest) {
        x += (nest.left + nest.width / 2 - x) * home;
        y += (nest.top + nest.height - y) * home - 46 * Math.sin(Math.PI * home);
        k += (nest.height / (240 * stage.scale) - 1) * home;
      }
      fire.style.opacity = String(ramp(t, 0.05, 0.4) * (nest ? 1 : 1 - home));
      fire.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
      if (!g) return;
      g.setTransform(sharp, 0, 0, sharp, (ROOM.width / 2) * sharp, ROOM.foot * sharp);
      g.clearRect(-ROOM.width / 2, -ROOM.foot, ROOM.width, ROOM.height);
      drawFire(g, sheets, t);
      if (!gone && !still) drawSparks(g, sparks, t);
    };
    /** Draws it. A picture that cannot be drawn never holds the page: the words come, and their buttons work. */
    const paint = () => {
      try {
        draw();
        return true;
      } catch (error) {
        console.error(error);
        setSafe(true);
        return false;
      }
    };
    const tick = (at: number) => {
      const passed = Math.min(0.05, (at - (last || at)) / 1000);
      last = at;
      now.t += passed * (now.hurry && now.t < SAFE + 0.4 ? 5 : 1);
      if (now.t >= SAFE) setSafe(true);
      if (now.left >= 0) now.left += passed;
      if (!paint()) return;
      if (now.left >= HOME) return now.then();
      frame = requestAnimationFrame(tick);
    };
    measure();
    const resized = () => {
      measure();
      paint();
    };
    window.addEventListener("resize", resized);
    if (still) {
      // one picture: the flame is back, and all is well
      now.t = Math.max(now.t, 5.6);
      paint();
      setSafe(true);
    } else frame = requestAnimationFrame(tick);
    // the words by their own time as well, when the pictures come too slowly to reach them
    const said = setTimeout(() => setSafe(true), (SAFE + 1) * 1000);
    return () => {
      clearTimeout(said);
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resized);
    };
  }, [sheets, still, circle, flame]);

  // the good news is read out as it comes, and the next Tab is its button
  useEffect(() => {
    if (safe) news.current?.focus({ preventScroll: true });
  }, [safe]);

  if (!sheets) return null;
  const leave = (then: () => void) => {
    if (going) return;
    setGoing(true);
    const now = clock.current;
    const close = () => {
      dialog.current?.close?.();
      then();
    };
    if (still || strained()) return close();
    now.then = sure(close, LEAVES_MS);
    now.left = 0;
  };
  return (
    <dialog
      ref={dialog}
      className={styles.scene}
      aria-labelledby="free-day"
      data-safe={safe || undefined}
      data-going={going || undefined}
      onPointerDown={() => {
        clock.current.hurry = true;
      }}
      onCancel={(e) => {
        e.preventDefault();
        leave(onClosed);
      }}
    >
      <div className={styles.page} data-part="page" />
      <div className={styles.dark} data-part="dark" />
      <canvas className={styles.ground} data-part="ground" aria-hidden="true" />
      <div className={styles.halo} data-part="halo" />
      <div className={styles.head} data-part="head" aria-hidden="true">
        <div data-part="dim">
          <Dressed face={face} outfit={outfit} size={240} />
        </div>
        <div className={styles.lit} data-part="lit">
          <Dressed face={face} outfit={outfit} size={240} />
        </div>
      </div>
      <div className={styles.fire} data-part="fire" aria-hidden="true">
        <canvas data-part="flame" />
      </div>
      <div className={styles.words}>
        <p className={styles.missed} aria-hidden={safe}>
          You missed {missed}
        </p>
        <div className={styles.safe} inert={!safe}>
          <h2 id="free-day" ref={news} tabIndex={-1}>
            Your streak is safe
          </h2>
          <p>One missed day a week is okay.</p>
          <button type="button" className={kit.go} onClick={() => leave(onStart ?? onClosed)}>
            <span>{onStart ? "Start the Daily 10" : "Got it"}</span>
          </button>
          {onStart && (
            <button type="button" className={styles.later} onClick={() => leave(onClosed)}>
              Later
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
