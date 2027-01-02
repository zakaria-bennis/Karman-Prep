"use client";

// The tutor application: one lake, from the first word to the last. Each answer lets a little more light over the water.
// Sending folds it into a letter, the letter goes up into the air, and a tern that was already coming by takes it in
// passing and is gone with it into the sunrise (lake/, letter.ts). With reduced motion the light still comes, all at once,
// and nothing flies.
import { useEffect, useRef, useState } from "react";
import { sendApplication, takeLink } from "@/app/(site)/teach/actions";
import { StepFrame } from "@/app/onboarding/_steps/StepFrame";
import { Progress } from "@/app/onboarding/_steps/Parts";
import { ROUTES } from "@/components/site/routes";
import { askedAt, type Field } from "@/lib/apply/ask";
import type { Kept, Sent } from "@/lib/apply/kept";
import { asks, COUNTED, sectionOf, text } from "@/lib/apply/rules";
import { hearBy, zoneOr } from "@/lib/apply/when";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import type { Way } from "./lake/engine";
import { Letter } from "./letter";
import { Day, Pick } from "./Drop";
import { Adult, Typed, Upload } from "./Fields";
import Link from "./Link";
import Next from "./Next";
import Opening from "./Opening";
import Review from "./Review";
import Video from "./Video";
import Week from "./Week";
import { dayOf, firstOf, useApplication } from "./useApplication";
import { whyNot } from "./useFiles";
import { useSky } from "./useSky";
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
  kept,
}: {
  /** What this browser left here last time. */
  kept: Kept | null;
}) {
  const app = useApplication(kept);
  const { at, a, opened } = app;
  const [linking, setLinking] = useState(false);
  /** A link to a laptop was opened here: on its way, or it opens nothing. */
  const [link, setLink] = useState<"opening" | "used" | "over" | "here" | null>(null);
  const [sure, setSure] = useState(false);
  const [wanted, setWanted] = useState(false);
  /** Sent just now, and not on a visit before. */
  const [fresh, setFresh] = useState(false);
  const [away, setAway] = useState(false);
  const made = useRef("");
  const root = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const name = firstOf(a);
  const later = at === "sent" && !fresh;
  const day = later ? 0.74 : dayOf(at, a, app.has);
  const { sky, lake, calm, rest } = useSky(day);
  const tern = useTern(!calm && (at === "reading" || at === "math" || at === "review"));
  const hear = app.sent
    ? W.sent.day(hearBy(app.sent.sent, app.sent.hearDays, zoneOr(app.sent.zone)))
    : "";

  // the private link: its key is read once and taken out of the address
  useEffect(() => {
    const read = async () => {
      const key = location.hash.slice(1);
      if (!/^[A-Za-z0-9_-]{20,}$/.test(key)) return;
      history.replaceState(null, "", location.pathname + location.search);
      setLink("opening");
      const r = await takeLink({ token: key }).catch(() => null);
      if (r?.ok && r.kept) {
        opened(r.kept);
        return setLink("here");
      }
      const why = r && !r.ok ? r.why : "server";
      if (why === "used" || why === "over") return setLink(why);
      // it did not get through: the key goes back, so loading the page again tries again
      history.replaceState(null, "", `#${key}`);
      app.setNote(whyNot(why));
      setLink(null);
    };
    void read();
    const again = () => void read();
    addEventListener("hashchange", again);
    return () => removeEventListener("hashchange", again);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once; `opened` and `setNote` never change
  }, []);
  // each answer: more light, and a ring on the water
  const was = useRef(day);
  useEffect(() => {
    if (sending.current) return;
    lake.current?.day(day);
    if (day > was.current && at !== "sent")
      lake.current?.ring((Math.random() - 0.5) * 1.6, 5.4 + Math.random() * 2, 0.5);
    was.current = day;
  }, [day, at, lake]);
  // where the words stand, it is a little darker
  useEffect(() => {
    if (later) lake.current?.shade(1.5);
    else if (at === "sent") lake.current?.shade(innerWidth < innerHeight ? 0.9 : 1.25, 0.66);
    else lake.current?.shade(at === "review" ? 1.3 : 1);
  }, [at, later, lake]);

  const from = useRef(`${at} ${linking} ${app.back}`);
  useEffect(() => {
    const now = `${at} ${linking} ${app.back}`;
    if (from.current === now) return;
    from.current = now;
    window.scrollTo({ top: 0 });
    const first = askedAt(at)?.fields[0];
    if (first && at !== "files" && first.kind === "text" && matchMedia("(hover: hover)").matches)
      return document.getElementById(`ta-${first.k}`)?.focus({ preventScroll: true });
    const h = root.current?.querySelector<HTMLElement>("h1");
    if (h) h.tabIndex = -1;
    h?.focus({ preventScroll: true });
  }, [at, linking, app.back]);

  const next = async () => {
    const bad = await app.next();
    if (bad) requestAnimationFrame(() => document.getElementById(`ta-${bad}`)?.focus());
  };
  /** It is sent when the files are in and the server has said yes; only then does anything fly. */
  const send = async () => {
    if (wanted || sending.current) return;
    setWanted(true);
    app.setNote("");
    await app.settled();
    const saved = await app.flush();
    const r = saved ? await sendApplication().catch(() => null) : null;
    setWanted(false);
    if (!r?.ok) return app.setNote(whyNot(r?.why ?? "server"));
    if ("missing" in r) {
      const part = sectionOf(r.missing);
      return part && app.mend(part, r.missing);
    }
    setFresh(true);
    await fly(r.sent);
  };
  const fly = async (sent: Sent) => {
    sending.current = true;
    const scene = lake.current;
    const bird = tern.current;
    if (calm || !scene || !bird || bird.video.readyState < 3) {
      // nothing flies: the words go, the light comes, the last words stand
      setAway(true);
      await pause(calm ? 200 : 500);
      scene?.day(1, 4);
      app.over(sent);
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
    app.over(sent);
    setAway(false);
    if (!flew) scene.day(1, 4);
    while (flew && !film.ended && root.current) await pause(200);
    scene.fly(null);
    sending.current = false;
  };

  const asked = askedAt(at);
  const step = COUNTED.indexOf(at === "math" ? "reading" : at);
  const closed = link === "used" || link === "over" ? W.closed[link] : null;
  const note = app.note || (app.unsaved ? W.form.unsaved : "");
  const said = note ? (
    <p className={s.problem} role="alert">
      <span>{note}</span>
    </p>
  ) : null;
  const first = at === "open" && !app.back && !link;
  return (
    <div
      ref={root}
      className={s.world}
      data-at={at}
      data-away={away || undefined}
      onFocus={(e) => e.target.matches("input:not([type=checkbox])") && rest(true)}
      onBlur={() => rest(false)}
    >
      {sky}
      <p className={s.sr} role="status">
        {fresh && app.sent ? `${W.sent.title(app.sent.first)}. ${hear}` : ""}
      </p>
      {first ? <Opening onStart={app.onward} /> : null}
      {first ? null : (
        <StepFrame
          long={at === "review"}
          progress={
            step < 0 || closed || app.back ? null : (
              <Progress
                total={COUNTED.length}
                at={step + 1}
                canBack={!away && !app.busy}
                onBack={linking ? () => setLinking(false) : app.before}
              />
            )
          }
        >
          {link === "opening" ? (
            <p className={s.line} role="status">
              {W.closed.opening}
            </p>
          ) : closed ? (
            <div className={s.step} key="closed">
              <h1>{closed.title}</h1>
              <p className={s.line}>{closed.line}</p>
              <button type="button" className="btn" onClick={() => setLink(null)}>
                <span className="lb">{app.back ? W.back.go : W.closed.go}</span>
              </button>
            </div>
          ) : app.back ? (
            <div className={s.step} key="back">
              <h1>{W.back.title(name)}</h1>
              <p className={s.line}>{W.back.line}</p>
              <button type="button" className="btn" onClick={() => app.go(at)}>
                <span className="lb">{W.back.go}</span>
              </button>
              {said}
              {app.guest ? null : (
                <button
                  type="button"
                  className={s.quiet}
                  disabled={app.busy}
                  onClick={() => (sure ? void app.fresh() : setSure(true))}
                >
                  {sure ? W.back.sure : W.back.fresh}
                </button>
              )}
            </div>
          ) : asked ? (
            <form
              className={s.step}
              key={at}
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void next();
              }}
            >
              <h1>{asked.title}</h1>
              {asked.lead ? <p className={s.line}>{asked.lead}</p> : null}
              <div className={s.fields}>
                {at === "files" ? (
                  <>
                    <Upload app={app} k="score" />
                    <Upload app={app} k="resume" />
                  </>
                ) : null}
                {asked.fields
                  .filter((f) => asks(f, a))
                  .map((f) => (
                    <Answer key={f.k} app={app} f={f} />
                  ))}
                {at === "you" ? (
                  <>
                    <Adult app={app} />
                    {/* nobody sees it: only a bot fills it in */}
                    <input
                      className={s.sr}
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      onChange={(e) => void (app.trap.current = e.target.value)}
                    />
                  </>
                ) : null}
              </div>
              {said}
              <button type="submit" className="btn" disabled={app.busy}>
                <span className="lb">{W.form.go}</span>
              </button>
            </form>
          ) : linking ? (
            <Link key="link" app={app} held={made} onBack={() => setLinking(false)} />
          ) : at === "reading" || at === "math" ? (
            <>
              <Video
                key={at}
                of={at}
                app={app}
                onBusy={rest}
                onLaptop={app.guest ? null : () => setLinking(true)}
                here={link === "here" && app.guest}
              />
              {said}
            </>
          ) : at === "review" ? (
            <Review app={app} sending={wanted} onSend={() => void send()} />
          ) : later && app.sent ? (
            <>
              <Next sent={app.sent} onSent={app.over} />
              <button
                type="button"
                className={s.quiet}
                disabled={app.busy}
                onClick={() => void app.fresh()}
              >
                {W.sent.another}
              </button>
            </>
          ) : app.sent ? (
            <div className={s.step} key={at}>
              <h1>{W.sent.title(app.sent.first)}</h1>
              <p className={s.line}>{hear}</p>
              <a className={`btn ${s.home}`} href={ROUTES.home}>
                <span className="lb">{W.sent.go}</span>
              </a>
            </div>
          ) : null}
        </StepFrame>
      )}
    </div>
  );
}
