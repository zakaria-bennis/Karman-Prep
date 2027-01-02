"use client";
// A picture of the student's best cards to send to a friend (founder, 2026-12-24: "maybe they can even share the
// collection and kind of flex it"). Up to five, in a fan, on the valley's night. It goes out through the phone's own
// share menu, or is saved where there is none. Only cards they hold can be in it, and it says nothing else of them.
import { useEffect, useRef, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { show } from "@/lib/flight/hold";
import { SheetPull } from "../SheetPull";
import { LEVELS, type Skill } from "../skills72";
import { CARD_FILES, cardId, cardPicture } from "./card";
import { CardPic } from "./CardPic";
import { createCards, type CardEngine } from "./engine";
import styles from "./shareCards.module.css";

const MOST = 5;
const WIDTH = 1080;
const HEIGHT = 1350;
const NAME = "my-skill-cards.png";

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = fail;
    img.src = src;
  });

/** A card drawn large by the 3D engine; its own smaller picture where that cannot be. */
async function drawn(engine: Promise<CardEngine> | null, sheet: HTMLCanvasElement, skill: Skill) {
  const id = cardId(skill.name);
  try {
    const cards = await engine;
    if (!id || !cards || !(await cards.want(id, skill.level, true, true))) throw new Error("no 3D");
    const out = document.createElement("canvas");
    out.width = 620;
    out.height = 868;
    cards.begin(1240, 1736);
    cards.card(id, skill.level, { x: 620, y: 868, h: 1680, yaw: 0, pitch: 0 }, 3.2);
    out.getContext("2d")?.drawImage(sheet, 0, 0, 620, 868);
    return out;
  } catch {
    return load(cardPicture(id, skill.level));
  }
}

/** "2 Platinum, 6 Gold, 9 Silver": what the whole subject's cards come to. */
const tallyOf = (skills: Skill[]) =>
  [4, 3, 2, 1]
    .map((level) => [skills.filter((s) => s.level === level).length, LEVELS[level]] as const)
    .filter(([n]) => n > 0)
    .map(([n, metal]) => `${n} ${metal}`)
    .join(", ");

async function paint(
  engine: Promise<CardEngine> | null,
  sheet: HTMLCanvasElement,
  chosen: Skill[],
  all: Skill[],
  font: string,
  /** Closed, or other cards picked since: the rest is not drawn. */
  gone: () => boolean
): Promise<Blob | null> {
  const cards: (HTMLCanvasElement | HTMLImageElement)[] = [];
  // one at a time: they share the one canvas
  for (const skill of chosen) {
    // a breath between two cards, so a press or a pull is answered while they are drawn
    await new Promise((next) => setTimeout(next, 16));
    if (gone()) return null;
    cards.push(await drawn(engine, sheet, skill));
  }
  const c = document.createElement("canvas");
  c.width = WIDTH;
  c.height = HEIGHT;
  const x = c.getContext("2d");
  if (!x) return null;
  x.fillStyle = "#0a0f24";
  x.fillRect(0, 0, WIDTH, HEIGHT);
  const sky = await load(`${CARD_FILES}sky.jpg`).catch(() => null);
  if (sky) {
    const z = Math.max(WIDTH / sky.width, 1000 / sky.height);
    x.drawImage(sky, (WIDTH - sky.width * z) / 2, 0, sky.width * z, sky.height * z);
  }
  const shade = x.createLinearGradient(0, 0, 0, HEIGHT);
  shade.addColorStop(0, "rgb(9 13 34 / 0.3)");
  shade.addColorStop(0.55, "rgb(9 13 34 / 0.8)");
  shade.addColorStop(0.74, "#0a0f24");
  x.fillStyle = shade;
  x.fillRect(0, 0, WIDTH, HEIGHT);
  x.textAlign = "center";
  x.fillStyle = "#f4f1ea";
  x.font = `700 104px ${font}`;
  x.fillText("My skill cards", WIDTH / 2, 196);
  x.font = `500 40px ${font}`;
  x.globalAlpha = 0.88;
  x.fillText(tallyOf(all), WIDTH / 2, 262);
  x.globalAlpha = 1;
  // the fan: the outer ones first, so the middle one lies on top
  const n = cards.length;
  const mid = (n - 1) / 2;
  const w = n > 3 ? 384 : n > 1 ? 434 : 578;
  [...cards.keys()]
    .sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid))
    .forEach((i) => {
      const o = i - mid;
      x.save();
      x.translate(WIDTH / 2 + o * (n > 3 ? 142 : 210), 700 + Math.abs(o) ** 1.7 * 30);
      x.rotate((o * 6 * Math.PI) / 180);
      x.shadowColor = "rgb(0 0 0 / 0.6)";
      x.shadowBlur = 42;
      x.shadowOffsetY = 20;
      x.drawImage(cards[i], -w / 2, -w * 0.7, w, w * 1.4);
      x.restore();
    });
  x.font = `600 42px ${font}`;
  x.fillText("karmanprep.com", WIDTH / 2, 1262);
  return new Promise((done) => c.toBlob(done, "image/png"));
}

export function ShareCards({
  skills,
  first,
  onClose,
}: {
  /** The subject's skills. */
  skills: Skill[];
  /** The one card to begin with; the best five otherwise. */
  first?: string;
  onClose: () => void;
}) {
  const best = skills.filter((s) => s.level > 0).sort((a, b) => b.level - a.level);
  const [chosen, setChosen] = useState<string[]>(() => {
    if (first) return [first];
    // the best in the middle of the fan
    const [a, b, c, d, e] = best.map((s) => s.name);
    return [d, b, a, c, e].filter(Boolean);
  });
  const [picture, setPicture] = useState<{ of: string; url: string; blob: Blob } | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const engine = useRef<{ sheet: HTMLCanvasElement; made: Promise<CardEngine> } | null>(null);
  const all = useRef(skills);

  useEffect(() => {
    const sheet = document.createElement("canvas");
    const made = createCards(sheet, { keep: 8 });
    made.catch(() => {});
    engine.current = { sheet, made };
    const el = box.current;
    if (el && !el.open) el.showModal();
    // the ring behind holds still: the device draws the picture, and not both
    const shown = show({}, "front");
    return () => {
      shown();
      made.then(
        (m) => m.dispose(),
        () => {}
      );
    };
  }, []);

  const names = chosen.join("|");
  useEffect(() => {
    let gone = false;
    let url = "";
    const cards = names.split("|").flatMap((n) => all.current.find((s) => s.name === n) ?? []);
    const font = box.current ? getComputedStyle(box.current).fontFamily : "sans-serif";
    const now = engine.current;
    paint(
      now?.made ?? null,
      now?.sheet ?? document.createElement("canvas"),
      cards,
      all.current,
      font,
      () => gone
    )
      .then((blob) => {
        if (gone) return;
        if (!blob) return setFailed(true);
        url = URL.createObjectURL(blob);
        setPicture({ of: names, url, blob });
        setFailed(false);
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [names]);

  /** The picture is of the cards picked now, not of the ones before. */
  const ready = picture?.of === names && !failed;
  const send = async () => {
    if (!picture || !ready) return;
    const file = new File([picture.blob], NAME, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        // closed without sending
        if ((e as Error).name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = picture.url;
    a.download = NAME;
    a.click();
  };
  const toggle = (name: string) =>
    setChosen((was) =>
      was.includes(name)
        ? was.length > 1
          ? was.filter((n) => n !== name)
          : was
        : was.length < MOST
          ? [...was, name]
          : was
    );
  // the card they came from is always among those to pick
  const offered = [...new Set([...(first ? [first] : []), ...best.map((s) => s.name)])].slice(
    0,
    10
  );

  return (
    <dialog
      ref={box}
      className={styles.share}
      aria-label="Share your cards"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <SheetPull onClose={() => box.current?.close()} />
      <div className={styles.box}>
        <button
          type="button"
          className={styles.x}
          aria-label="Close"
          onClick={() => box.current?.close()}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div
          className={styles.picture}
          data-busy={(!picture && !failed) || undefined}
          data-making={(!ready && !failed) || undefined}
        >
          {picture && (
            // eslint-disable-next-line @next/next/no-img-element -- made here, in the browser
            <img
              src={picture.url}
              alt={`My skill cards: ${chosen.join(", ")}. ${tallyOf(skills)}. karmanprep.com`}
            />
          )}
          <p role="status">{!ready && !failed && "Making your picture"}</p>
        </div>
        <div className={styles.pick}>
          <h2>Share your cards</h2>
          <p>
            {failed
              ? "The picture could not be made. Close this and try again."
              : `Pick up to ${MOST} for the picture.`}
          </p>
          <ul>
            {offered.map((name) => {
              const skill = skills.find((s) => s.name === name);
              return (
                skill && (
                  <li key={name}>
                    <button
                      type="button"
                      aria-pressed={chosen.includes(name)}
                      aria-label={`${name}, ${LEVELS[skill.level]}`}
                      onClick={() => toggle(name)}
                    >
                      <CardPic skill={name} level={skill.level} eager />
                    </button>
                  </li>
                )
              );
            })}
          </ul>
          <div className={styles.send}>
            <button
              type="button"
              className={`${kit.go} ${kit.start}`}
              disabled={!ready}
              onClick={send}
            >
              Share
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
