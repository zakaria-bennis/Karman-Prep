// Confetti: paper thrown up from the middle of a box, which then tumbles down and is cleared away. One function for
// the calendar (a session booked, hours bought, the welcome) and for an activity's ending. With less motion, none.
import gsap from "gsap";
import { prefersStill } from "@/lib/painting/motion";

/** How each place throws it: its papers, how high it starts, how wide and how far it flies, how it falls. */
const LOOKS = {
  calendar: {
    papers: ["#2fd08c", "#5aa9ff", "#ff3d9a", "#ffc94a", "#a08cff", "#ff8a5c"],
    top: "38%",
    fan: 2.4,
    near: 80,
    reach: [120, 0.42],
    fall: [0.7, 120],
    drift: 80,
  },
  ending: {
    papers: ["#23a26d", "#ffc81a", "#4f8dff", "#ff6b8a", "#fffdf8"],
    top: "42%",
    fan: 2.6,
    near: 90,
    reach: [140, 0.5],
    fall: [0.6, 140],
    drift: 90,
  },
} as const;

/** Throws it from the middle of `host`, `after` seconds from now. `host` must be positioned; the paper is drawn over
 *  whatever is in it. Returns what clears it away early. */
export function confetti(
  host: HTMLElement | null,
  { look, pieces, after = 0 }: { look: keyof typeof LOOKS; pieces: number; after?: number }
) {
  if (!host || prefersStill()) return;
  const { papers, top, fan, near, reach, fall, drift } = LOOKS[look];
  const box = host.getBoundingClientRect();
  const made: HTMLElement[] = [];
  const go = () => {
    for (let i = 0; i < pieces; i++) {
      const bit = document.createElement("i");
      const wide = 6 + Math.random() * 6;
      bit.setAttribute("aria-hidden", "true");
      bit.style.cssText = `position:absolute;left:50%;top:${top};width:${wide}px;height:${
        wide * (Math.random() < 0.5 ? 1 : 0.45)
      }px;border-radius:${Math.random() < 0.3 ? "50%" : "2px"};background:${
        papers[i % papers.length]
      };pointer-events:none;z-index:3`;
      made.push(bit);
    }
    // all of them on the page before the first is set moving: GSAP measures a piece as it takes it, and one more piece
    // added after each measure had the browser lay the whole page out again, 70 times (0.7 seconds of a frozen page)
    host.append(...made);
    for (const bit of made) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * fan;
      const far = near + Math.random() * Math.max(reach[0], box.width * reach[1]);
      gsap
        .timeline({ onComplete: () => bit.remove() })
        .fromTo(
          bit,
          { x: 0, y: 0, scale: 0.4, rotation: 0 },
          {
            x: Math.cos(angle) * far,
            y: Math.sin(angle) * far * 0.9,
            scale: 1,
            rotation: (Math.random() - 0.5) * 540,
            duration: 0.55 + Math.random() * 0.25,
            ease: "power3.out",
          }
        )
        .to(bit, {
          y: `+=${box.height * fall[0] + Math.random() * fall[1]}`,
          x: `+=${(Math.random() - 0.5) * drift}`,
          rotation: `+=${(Math.random() - 0.5) * 720}`,
          opacity: 0,
          duration: 1.3 + Math.random() * 0.7,
          ease: "power1.in",
        });
    }
  };
  const timer = after ? window.setTimeout(go, after * 1000) : undefined;
  if (!after) go();
  return () => {
    window.clearTimeout(timer);
    made.forEach((bit) => bit.remove());
  };
}
