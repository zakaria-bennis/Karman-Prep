// /dev/intros: the two concepts for the home page's intro (founder, 2026-12-11: "an insane looking intro to
// the actual homepage website and add our intro music"), each played over the real home page so the
// hand-off into the valley is the real one. The real home page plays concept A until he picks; the other
// is then deleted (src/components/site/home/intro/). Production builds return 404.
//
//   (no pick)        the list of concepts
//   ?pick=a|b        that concept; it plays on every load here, not once per visit
//   &mode=dark       dark mode (light is the default); the switch in the corner works too
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomePage from "@/app/(site)/page";
import "@/app/(site)/site-styles";
import styles from "./intros.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Intros (dev)",
  robots: { index: false, follow: false },
};

const CONCEPTS: { id: "a" | "b"; name: string; line: string }[] = [
  {
    id: "a",
    name: "A: First light",
    line: "Night above the clouds. A line of light opens on the horizon, the sky warms, the name comes into focus, and the cloud rises until the screen is mist. The mist then drains off the valley as the sun climbs.",
  },
  {
    id: "b",
    name: "B: Ink and wash",
    line: "A sheet of paper. Three washes of watercolour bloom on it, the name is written over them in ink, then the colour floods the sheet and clears into the valley.",
  },
];

/** Runs before the home page's own scripts: which concept, played on every load, in which mode. */
const boot = (pick: string, mode: "dark" | "light") =>
  `(function(){var d=document.documentElement;d.setAttribute("data-intro-pick","${pick}");d.setAttribute("data-intro-force","");try{localStorage.setItem("karman-site-theme","${mode}")}catch(e){}})();`;

export default async function IntrosDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const concept = CONCEPTS.find((c) => c.id === one(q.pick));
  if (!concept) {
    return (
      <div className={styles.index}>
        <main>
          <h1>Home page intro: which one?</h1>
          <p>
            Each one plays over the real home page, then hands over to the valley. Press &quot;Turn
            on sound&quot; while it plays to hear it with the music. Reload the page to watch it
            again. It does not play if your device asks for reduced motion or the painting is held
            still.
          </p>
          <ul>
            {CONCEPTS.map((c) => (
              <li key={c.id}>
                <strong>{c.name}</strong>
                <p>{c.line}</p>
                <a href={`?pick=${c.id}`}>Light</a>
                <a href={`?pick=${c.id}&mode=dark`}>Dark</a>
              </li>
            ))}
          </ul>
        </main>
      </div>
    );
  }
  const mode = one(q.mode) === "dark" ? "dark" : "light";
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: boot(concept.id, mode) }} />
      <HomePage />
    </>
  );
}
