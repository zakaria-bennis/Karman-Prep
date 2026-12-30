"use client";

// The tutor portal on the phone at the opening of For tutors (founder, 2026-12-30): Today, Students, Schedule and
// Statuses, one after another without end, with only the portal's own selector sliding between them. It is the real
// portal, filmed over made-up students by day and by night (scripts/dev/tutor-film.mjs), and it follows the page's mode.
// Under the film stands its first picture, which is all there is with less motion, and until the film can play. A tap
// holds it, a second tap lets it go on. It plays only while it is on screen.
import { useEffect, useRef, useState } from "react";
import ByMode, { MODES } from "@/components/site/ByMode";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { useStill } from "@/lib/painting/useStill";

const SRC = "/site/tutors/film-phone";

export default function PhoneFilm({
  alt,
  hold,
  letGo,
}: {
  alt: string;
  /** What the tap does, for a screen reader: while it plays, and while it is held. */
  hold: string;
  letGo: string;
}) {
  const lessMotion = useStill();
  // the server cannot know who asked for less motion, so the film comes once the page is up
  const still = !useMounted() || lessMotion;
  const box = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(false);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (still || !el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [still]);

  useEffect(() => {
    const el = box.current;
    if (still || !el) return;
    const films = [...el.querySelectorAll("video")];
    /** The film of the page's mode plays; the other rests. */
    const turn = () => {
      const on = films.find((v) => getComputedStyle(v).display !== "none");
      for (const v of films) if (v !== on) v.pause();
      if (!on) return;
      if (seen && !held) void on.play().catch(() => {});
      else on.pause();
    };
    turn();
    const page = el.closest("[data-mode]");
    if (!page) return;
    const mode = new MutationObserver(turn);
    mode.observe(page, { attributeFilter: ["data-mode"] });
    return () => mode.disconnect();
  }, [still, seen, held]);

  return (
    <>
      <ByMode src={SRC} alt={alt} width={360} height={789} />
      {!still && (
        <button
          ref={box}
          type="button"
          className="au-film"
          aria-label={held ? letGo : hold}
          onClick={() => setHeld(!held)}
        >
          {MODES.map((when) => (
            <video
              key={when}
              data-when={when}
              src={`${SRC}-${when}.mp4`}
              // the film shows nothing of its own until it plays: its first picture stands behind it
              preload="none"
              muted
              loop
              playsInline
              disableRemotePlayback
              tabIndex={-1}
              aria-hidden="true"
            />
          ))}
        </button>
      )}
    </>
  );
}
