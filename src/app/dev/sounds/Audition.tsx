"use client";
// The audition page's one screen. Everything here plays through the real engine
// (src/lib/sound/engine.ts), so the switches at the top silence it exactly as Settings would.
import { useState, useSyncExternalStore } from "react";
import {
  SOUNDS,
  SOUND_IDS,
  TAKES,
  coinShower,
  type Kind,
  type Sound,
  type SoundId,
} from "@/lib/sound/catalog";
import { lengthOf } from "@/lib/sound/dsp";
import {
  playSound,
  setSound,
  setSoundKinds,
  setSoundVolume,
  soundLog,
  subscribeSoundLog,
} from "@/lib/sound/engine";
import { coin, quizSoundsEnabled, setQuizSounds, subscribeQuizSounds } from "@/lib/sound";
import s from "./sounds.module.css";

const GROUPS: { kind: Kind; title: string; about: string }[] = [
  { kind: "answers", title: "Answers", about: "The quiz telling the student what happened." },
  { kind: "rewards", title: "Coins and rewards", about: "Something earned or done." },
  { kind: "taps", title: "Typing and taps", about: "The page answering a finger." },
];

const facts = (sound: Sound) =>
  `${Math.round(lengthOf(sound.layers) * 1000)} ms, peak ${sound.peakDb} dB`;

function Row({ id, sound, take }: { id: string; sound: Sound; take?: string }) {
  return (
    <li className={s.row} data-sound={id}>
      <button type="button" className={s.play} onClick={() => playSound(id, sound)}>
        <span aria-hidden="true">▶</span>
        <span className={s.sr}>Play {sound.label}</span>
      </button>
      <div>
        <b>{take ? `${take}: ${sound.label.split(": ")[1] ?? sound.label}` : sound.label}</b>
        {!take && <p>{sound.when}</p>}
      </div>
      <span className={s.facts}>{facts(sound)}</span>
    </li>
  );
}

function Switch({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <label className={s.switch}>
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  );
}

export function Audition() {
  const [all, setAll] = useState(true);
  const [kinds, setKinds] = useState({ answers: true, keys: true, rewards: true });
  const [volume, setVolume] = useState(70);
  const quiz = useSyncExternalStore(subscribeQuizSounds, quizSoundsEnabled, () => true);
  const log = useSyncExternalStore(
    subscribeSoundLog,
    () => soundLog().length,
    () => 0
  );
  const kind = (key: keyof typeof kinds) => (on: boolean) => {
    const next = { ...kinds, [key]: on };
    setKinds(next);
    setSoundKinds(next);
  };
  const last = soundLog().slice(-6).reverse();

  return (
    <main className={s.page}>
      <h1>Sounds</h1>
      <p className={s.lead}>
        Every sound Karman makes. Press a button to hear one. Five of them have three takes: A is
        the one in use now.
      </p>

      <section className={s.panel} aria-label="Switches">
        <Switch label="Sounds" on={all} set={(on) => (setAll(on), setSound(on))} />
        <Switch label="Answers" on={kinds.answers} set={kind("answers")} />
        <Switch label="Typing and taps" on={kinds.keys} set={kind("keys")} />
        <Switch label="Coins and rewards" on={kinds.rewards} set={kind("rewards")} />
        <Switch label="The quiz's own switch" on={quiz} set={setQuizSounds} />
        <label className={s.switch}>
          Volume {volume}%
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={volume}
            onChange={(e) => {
              setVolume(Number(e.target.value));
              setSoundVolume(Number(e.target.value));
            }}
          />
        </label>
      </section>

      <section>
        <h2>Pick one of three</h2>
        <p className={s.about}>The five sounds heard most.</p>
        {(Object.keys(TAKES) as (keyof typeof TAKES)[]).map((id) => (
          <div key={id} className={s.takes}>
            <h3>{SOUNDS[id].label}</h3>
            <ul>
              <Row id={id} sound={{ ...SOUNDS[id], label: "A: in use now" }} take="A" />
              {TAKES[id].map((take, i) => (
                <Row key={take.label} id={`${id}-take-${"bc"[i]}`} sound={take} take={"BC"[i]} />
              ))}
            </ul>
          </div>
        ))}
      </section>

      {GROUPS.map((group) => (
        <section key={group.kind}>
          <h2>{group.title}</h2>
          <p className={s.about}>{group.about}</p>
          <ul>
            {SOUND_IDS.filter((id) => SOUNDS[id].kind === group.kind).map((id: SoundId) => (
              <Row key={id} id={id} sound={SOUNDS[id]} />
            ))}
            {group.kind === "rewards" && (
              <>
                {[4, 8, 16].map((n) => (
                  <Row
                    key={n}
                    id={`coins-${n}`}
                    sound={{ ...coinShower(n), label: `Coin payout, ${n} coins` }}
                  />
                ))}
                <li className={s.row}>
                  <button
                    type="button"
                    className={s.play}
                    onClick={() => {
                      for (let i = 1; i <= 8; i++) window.setTimeout(() => coin(i), i * 110);
                    }}
                  >
                    <span aria-hidden="true">▶</span>
                    <span className={s.sr}>Play eight coins landing</span>
                  </button>
                  <div>
                    <b>Eight coins landing</b>
                    <p>A quiz ending: coins fly to the counter, each one a little higher</p>
                  </div>
                </li>
              </>
            )}
          </ul>
        </section>
      ))}

      <aside className={s.log} aria-live="polite" data-log={log}>
        <b>Just played</b>
        {last.length === 0 ? (
          <span>Nothing yet</span>
        ) : (
          last.map((h, i) => <span key={`${h.at}-${i}`}>{h.id}</span>)
        )}
      </aside>
    </main>
  );
}
