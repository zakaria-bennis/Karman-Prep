"use client";

// The tutor application: one lake, from the first word to the last. Each answer lets a little more light over the water.
// Sending folds it into a letter, the letter drifts down to the lake, and a swan comes in, takes it and flies off with it
// into the sunrise (lake/, letter.ts). With reduced motion the light still comes, all at once, and nothing flies.
import { useCallback, useEffect, useRef, useState } from "react";
import { StepFrame } from "@/app/onboarding/_steps/StepFrame";
import { Progress } from "@/app/onboarding/_steps/Parts";
import { useStill } from "@/lib/painting/useStill";
import { startLake, type Lake, type Way } from "./lake/engine";
import { Letter } from "./letter";
import { Adult, Pill, Upload } from "./Fields";
import Later from "./Later";
import Video, { clock, type VideoSet } from "./Video";
import { STEPS, dayOf, firstOf, useApplication, type At, type Start } from "./useApplication";
import { W, type Stage } from "./words";
import s from "./form.module.css";

const ASKED: readonly At[] = ["you", "files", "video", "review"];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The swan's film and its numbers, fetched while the applicant looks over the application. */
function useSwan(wanted: boolean) {
  const got = useRef<{ video: HTMLVideoElement; way: Way } | null>(null);
  useEffect(() => {
    if (!wanted || got.current) return;
    const video = document.createElement("video");
    Object.assign(video, { muted: true, playsInline: true, preload: "auto" });
    video.className = s.sr;
    video.setAttribute("aria-hidden", "true");
    for (const [src, type] of [
      ["/tutor-lake/swan.mp4", 'video/mp4; codecs="avc1.4d0028"'],
      ["/tutor-lake/swan.webm", "video/webm"],
    ]) {
      const from = document.createElement("source");
      Object.assign(from, { src, type });
      video.append(from);
    }
    document.body.append(video);
    void fetch("/tutor-lake/way.json")
      .then((r) => r.json() as Promise<Way>)
      .then((way) => {
        got.current = { video, way };
      })
      .catch(() => video.remove());
  }, [wanted]);
  useEffect(() => () => got.current?.video.remove(), []);
  return got;
}

export default function Application({
  start,
  video,
  fail,
  stage: first,
}: {
  start: Start;
  video: VideoSet;
  fail: boolean;
  stage: Stage;
}) {
  const app = useApplication(start);
  const { at, a } = app;
  const [stage, setStage] = useState(first);
  const [up, setUp] = useState(false);
  const [away, setAway] = useState(false);
  const calm = useStill();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lake = useRef<Lake | null>(null);
  const sending = useRef(false);
  const name = firstOf(a.name);
  const day = dayOf(at, a);
  const swan = useSwan(!calm && (at === "video" || at === "review"));

  const opening = useRef(day);
  useEffect(() => {
    if (!canvas.current) return;
    const made = startLake(canvas.current, opening.current, () => setUp(true));
    lake.current = made;
    return () => made?.stop();
  }, []);
  useEffect(() => lake.current?.still(calm), [calm]);
  // each answer: more light, and a ring on the water
  const was = useRef(day);
  useEffect(() => {
    if (sending.current) return;
    lake.current?.day(day);
    if (day > was.current && at !== "sent" && at !== "later")
      lake.current?.ring((Math.random() - 0.5) * 1.6, 5.4 + Math.random() * 2, 0.5);
    was.current = day;
  }, [day, at]);
  // where the words stand, it is a little darker
  useEffect(() => {
    if (at === "sent") lake.current?.shade(innerWidth < innerHeight ? 0.9 : 1.25, 0.66);
    else lake.current?.shade(at === "later" ? 1.5 : 1);
  }, [at]);
  const rest = useCallback((on: boolean) => lake.current?.rest(on), []);

  const from = useRef(at);
  useEffect(() => {
    if (from.current === at) return;
    from.current = at;
    window.scrollTo({ top: 0 });
    if (at === "you" && matchMedia("(hover: hover)").matches)
      return document.getElementById("ta-name")?.focus({ preventScroll: true });
    const h = root.current?.querySelector<HTMLElement>("h1");
    if (h) h.tabIndex = -1;
    h?.focus({ preventScroll: true });
  }, [at]);

  const next = () => {
    const bad = app.next();
    if (bad) requestAnimationFrame(() => document.getElementById(`ta-${bad}`)?.focus());
  };
  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    const scene = lake.current;
    const bird = swan.current;
    if (calm || !scene || !bird || bird.video.readyState < 3) {
      // nothing flies: the words go, the light comes, the last words stand
      setAway(true);
      await pause(calm ? 200 : 500);
      scene?.day(1, 4);
      app.go("sent");
      setAway(false);
      sending.current = false;
      return;
    }
    const { video: film, way } = bird;
    setAway(true);
    scene.shade(0);
    scene.day(1, 13);
    const letter = new Letter(a.name.trim());
    root.current?.append(letter.host);
    let flew = false;
    try {
      const folded = letter.fold();
      await pause(700);
      film.currentTime = 0;
      await film.play();
      scene.fly(film, way);
      flew = true;
      await folded;
      await pause(120);
      letter.drift(
        way,
        () => film.currentTime,
        () => scene.ring(way.letter[0], way.letter[1], 0.42)
      );
      // the last words come once the swan has the letter and turns away
      while (film.currentTime < 9.7 && !film.ended) await pause(120);
    } catch {
      letter.end();
    }
    app.go("sent");
    setAway(false);
    if (!flew) scene.day(1, 4);
    while (flew && !film.ended && root.current) await pause(200);
    scene.fly(null);
    sending.current = false;
  };

  const step = ASKED.indexOf(at);
  const rows: [string, string, At][] = [
    ["Name", a.name, "you"],
    ["Email", a.email, "you"],
    ["Score", a.score, "files"],
    ["Resume", a.resume, "files"],
    ["Video", a.video ? clock(a.video.seconds) : "", "video"],
  ];
  return (
    <div
      ref={root}
      className={s.world}
      data-at={at}
      data-away={away || undefined}
      onFocus={(e) => e.target.matches("input[type=text], input[type=email]") && rest(true)}
      onBlur={() => rest(false)}
    >
      <div className={s.sky} aria-hidden="true">
        <canvas ref={canvas} data-up={up || undefined} />
      </div>
      <p className={s.sr} role="status">
        {away || at === "sent" ? `${W.sent.title(name)}. ${W.sent.day}` : ""}
      </p>
      <StepFrame
        progress={
          step < 0 ? null : (
            <Progress
              total={ASKED.length}
              at={step + 1}
              canBack={!away}
              onBack={() => app.go(STEPS[STEPS.indexOf(at) - 1])}
            />
          )
        }
      >
        {app.back ? (
          <div className={s.step} key="back">
            <h1>{W.back.title(name)}</h1>
            <p className={s.line}>{W.back.line}</p>
            <button type="button" className="btn" onClick={() => app.go(at)}>
              <span className="lb">{W.back.go}</span>
            </button>
            <button type="button" className={s.quiet} onClick={app.fresh}>
              {W.back.fresh}
            </button>
          </div>
        ) : at === "open" ? (
          <div className={s.step} key={at}>
            <h1>{W.open.title}</h1>
            <p className={s.line}>{W.open.line}</p>
            <p className={s.line}>{W.open.next}</p>
            <button type="button" className="btn" onClick={next}>
              <span className="lb">{W.open.go}</span>
            </button>
          </div>
        ) : at === "you" || at === "files" ? (
          <form
            className={s.step}
            key={at}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <h1>{at === "you" ? W.you.title : W.files.title(name)}</h1>
            <div className={s.fields}>
              {at === "you" ? (
                <>
                  <Pill app={app} k="name" label={W.you.name} />
                  <Pill app={app} k="email" label={W.you.email} />
                  <Adult app={app} />
                </>
              ) : (
                <>
                  <Upload app={app} k="score" fail={fail} />
                  <Upload app={app} k="resume" />
                </>
              )}
            </div>
            {at === "files" ? <p className={s.line}>{W.files.private}</p> : null}
            <button type="submit" className="btn">
              <span className="lb">{at === "you" ? W.you.go : W.files.go}</span>
            </button>
          </form>
        ) : at === "video" ? (
          <Video app={app} set={video} onBusy={rest} onUsed={() => app.go("review")} />
        ) : at === "review" ? (
          <div className={s.step} key={at}>
            <h1>{W.review.title(name)}</h1>
            <dl className={s.look}>
              {rows.map(([label, value, to]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                  <button
                    type="button"
                    className={s.quiet}
                    onClick={() => app.go(to)}
                    aria-label={`${W.review.change}: ${label}`}
                  >
                    {W.review.change}
                  </button>
                </div>
              ))}
            </dl>
            <button type="button" className="btn" onClick={() => void send()}>
              <span className="lb">{W.review.go}</span>
            </button>
          </div>
        ) : at === "sent" ? (
          <div className={s.step} key={at}>
            <h1>{W.sent.title(name)}</h1>
            <p className={s.line}>{W.sent.day}</p>
            <button type="button" className={s.quiet} onClick={() => app.go("later")}>
              {W.sent.go}
            </button>
          </div>
        ) : (
          <Later stage={stage} first={name} onStage={setStage} />
        )}
      </StepFrame>
    </div>
  );
}
