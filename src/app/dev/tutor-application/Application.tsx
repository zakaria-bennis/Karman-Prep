"use client";

// The tutor application: one lake, from the first word to the last. Each answer lets a little more light over the water.
// Sending folds it into a letter, the letter goes up into the air, and a tern that was already coming by takes it in
// passing and is gone with it into the sunrise (lake/, letter.ts). With reduced motion the light still comes, all at once,
// and nothing flies.
import { useCallback, useEffect, useRef, useState } from "react";
import { StepFrame } from "@/app/onboarding/_steps/StepFrame";
import { Progress } from "@/app/onboarding/_steps/Parts";
import { ROUTES } from "@/components/site/routes";
import { useStill } from "@/lib/painting/useStill";
import { startLake, type Lake, type Way } from "./lake/engine";
import { Letter } from "./letter";
import { askedAt, type Field } from "./ask";
import { Day, Pick } from "./Drop";
import { Adult, Typed, Upload } from "./Fields";
import Later from "./Later";
import Link from "./Link";
import Opening from "./Opening";
import Review from "./Review";
import Video, { type VideoSet } from "./Video";
import Week from "./Week";
import { asks, COUNTED, dayOf, firstOf, text, useApplication, type Start } from "./useApplication";
import { W, type Stage } from "./words";
import s from "./form.module.css";

/** In the film: when the last words come, as the tern turns away with the letter. */
const WORDS = 1.35;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Answer = ({ app, f }: { app: ReturnType<typeof useApplication>; f: Field }) =>
  f.kind === "pick" ? (
    <Pick app={app} f={f} />
  ) : f.kind === "week" ? (
    <Week app={app} f={f} />
  ) : f.kind === "date" ? (
    <Day app={app} f={f} />
  ) : (
    <Typed app={app} f={f} />
  );

/** The tern's film and its numbers, fetched while the applicant looks over the application. */
function useTern(wanted: boolean) {
  const got = useRef<{ video: HTMLVideoElement; way: Way } | null>(null);
  useEffect(() => {
    if (!wanted || got.current) return;
    const video = document.createElement("video");
    Object.assign(video, { muted: true, playsInline: true, preload: "auto" });
    video.className = s.sr;
    video.setAttribute("aria-hidden", "true");
    for (const [src, type] of [
      ["/tutor-lake/tern.mp4", 'video/mp4; codecs="avc1.4d002a"'],
      ["/tutor-lake/tern.webm", "video/webm"],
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
  link,
}: {
  start: Start;
  video: VideoSet;
  fail: boolean;
  stage: Stage;
  /** The private link for a laptop: being made on the phone, or just opened there. */
  link?: "make" | "open";
}) {
  const app = useApplication(start);
  const { at, a } = app;
  const [stage, setStage] = useState(first);
  const [linking, setLinking] = useState(link === "make");
  const [up, setUp] = useState(false);
  const [away, setAway] = useState(false);
  const calm = useStill();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lake = useRef<Lake | null>(null);
  const sending = useRef(false);
  const name = firstOf(a);
  const day = dayOf(at, a);
  const tern = useTern(!calm && (at === "reading" || at === "math" || at === "review"));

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
    else lake.current?.shade(at === "later" ? 1.5 : at === "review" ? 1.3 : 1);
  }, [at]);
  const rest = useCallback((on: boolean) => lake.current?.rest(on), []);

  const from = useRef(`${at} ${linking}`);
  useEffect(() => {
    const now = `${at} ${linking}`;
    if (from.current === now) return;
    from.current = now;
    window.scrollTo({ top: 0 });
    const first = askedAt(at)?.fields[0];
    if (
      first &&
      at !== "files" &&
      (first.kind === "text" || first.kind === "long") &&
      matchMedia("(hover: hover)").matches
    )
      return document.getElementById(`ta-${first.k}`)?.focus({ preventScroll: true });
    const h = root.current?.querySelector<HTMLElement>("h1");
    if (h) h.tabIndex = -1;
    h?.focus({ preventScroll: true });
  }, [at, linking]);

  const next = () => {
    const bad = app.next();
    if (bad) requestAnimationFrame(() => document.getElementById(`ta-${bad}`)?.focus());
  };
  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    const scene = lake.current;
    const bird = tern.current;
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
    scene.day(1, 10);
    const letter = new Letter(`${name} ${text(a.last)}`);
    root.current?.append(letter.host);
    let flew = false;
    try {
      // the tern is on its way while the paper is still being folded
      const folded = letter.fold();
      await pause(Math.max(0, letter.ready - way.tossed * 1000));
      film.currentTime = 0;
      await film.play();
      scene.fly(film, way);
      flew = true;
      await folded;
      letter.toss(way, () => film.currentTime);
      while (film.currentTime < way.taken + WORDS && !film.ended) await pause(60);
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

  const asked = askedAt(at);
  const step = COUNTED.indexOf(at === "math" ? "reading" : at);
  return (
    <div
      ref={root}
      className={s.world}
      data-at={at}
      data-away={away || undefined}
      onFocus={(e) => e.target.matches("input:not([type=checkbox]), textarea") && rest(true)}
      onBlur={() => rest(false)}
    >
      <div className={s.sky} aria-hidden="true">
        <canvas ref={canvas} data-up={up || undefined} />
      </div>
      <p className={s.sr} role="status">
        {away || at === "sent" ? `${W.sent.title(name)}. ${W.sent.day}` : ""}
      </p>
      {at === "open" && !app.back ? <Opening onStart={app.onward} /> : null}
      {at === "open" && !app.back ? null : (
        <StepFrame
          long={at === "review"}
          progress={
            step < 0 ? null : (
              <Progress
                total={COUNTED.length}
                at={step + 1}
                canBack={!away}
                onBack={linking ? () => setLinking(false) : app.before}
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
          ) : asked ? (
            <form
              className={s.step}
              key={at}
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                next();
              }}
            >
              <h1>{asked.title}</h1>
              {asked.lead ? <p className={s.line}>{asked.lead}</p> : null}
              <div className={s.fields}>
                {at === "files" ? (
                  <>
                    <Upload app={app} k="score" fail={fail} />
                    <Upload app={app} k="resume" />
                  </>
                ) : null}
                {asked.fields
                  .filter((f) => asks(f, a))
                  .map((f) => (
                    <Answer key={f.k} app={app} f={f} />
                  ))}
                {at === "you" ? <Adult app={app} /> : null}
              </div>
              <button type="submit" className="btn">
                <span className="lb">{W.form.go}</span>
              </button>
            </form>
          ) : linking ? (
            <Link key="link" app={app} onBack={() => setLinking(false)} />
          ) : at === "reading" || at === "math" ? (
            <Video
              key={at}
              of={at}
              app={app}
              set={video}
              onBusy={rest}
              onLaptop={() => setLinking(true)}
              here={link === "open" && at === start.at}
            />
          ) : at === "review" ? (
            <Review app={app} onSend={() => void send()} />
          ) : at === "sent" ? (
            <div className={s.step} key={at}>
              <h1>{W.sent.title(name)}</h1>
              <p className={s.line}>{W.sent.day}</p>
              <a className={`btn ${s.home}`} href={ROUTES.home}>
                <span className="lb">{W.sent.go}</span>
              </a>
            </div>
          ) : (
            <Later stage={stage} first={name} onStage={setStage} />
          )}
        </StepFrame>
      )}
    </div>
  );
}
