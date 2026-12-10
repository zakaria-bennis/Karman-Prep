// /dev/valleys: how clean the home page's drawn landscape should be (founder, 2026-12-10: "Just make the
// drawings cleaner and keep that full video look where it's like constantly moving slightly, and as you
// scroll, like you go down through the clouds that it was before"). The landscape is the one the home page
// flew before the filmed descent (commit 378042d3^1); the real home page sits on top. Nothing here replaces
// anything on the real site; production builds return 404.
//
//   (no option)                    the list of options
//   ?option=before|1|2|3           the landscape as it was, or one of three levels of cleaner
//   &mode=dark                     dark mode (light is the default); the switch in the corner works too
//   &pixels=900000                 a fixed picture size (screenshots drawn in software)
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomePage from "@/app/(site)/page";
import "@/app/(site)/site-styles";
import ValleyStage from "./ValleyStage";
import "./valleys.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Valleys (dev)",
  robots: { index: false, follow: false },
};

const OPTIONS: { id: string; clean: 0 | 1 | 2 | 3; name: string; line: string }[] = [
  {
    id: "before",
    clean: 0,
    name: "Before",
    line: "The home page's drawn valley exactly as it was before the space film. For comparison.",
  },
  {
    id: "1",
    clean: 1,
    name: "Option 1: a little cleaner",
    line: "Less haze and mist, a little less grain on the rock, softer dark corners. Closest to before.",
  },
  {
    id: "2",
    clean: 2,
    name: "Option 2: cleaner",
    line: "Clear air, half the mist, smoother rock and tidier snow lines, natural colour, a sharper picture.",
  },
  {
    id: "3",
    clean: 3,
    name: "Option 3: cleanest",
    line: "Crisp: almost no haze, smooth rock, clean snow and forest edges, no flower specks, more contrast.",
  },
];

/** Runs before the page's own scripts: the page's mode, and Save-Data so the hidden film downloads nothing. */
const boot = (mode: "dark" | "light") =>
  `(function(){var d=document.documentElement;d.setAttribute("data-vx","${mode}");try{localStorage.setItem("karman-site-theme","${mode}")}catch(e){}try{Object.defineProperty(navigator,"connection",{value:{saveData:true},configurable:true})}catch(e){}})();`;

export default async function ValleysDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const option = OPTIONS.find((o) => o.id === one(q.option));
  if (!option) {
    return (
      <div className="vx-index">
        <main>
          <h1>Home page background: how clean?</h1>
          <p>
            Each one is the real home page on the drawn valley from before the space film. Scroll to
            fly down through the clouds.
          </p>
          <ul>
            {OPTIONS.map((o) => (
              <li key={o.id}>
                <strong>{o.name}</strong>
                <p>{o.line}</p>
                <a href={`?option=${o.id}`}>Light</a>
                <a href={`?option=${o.id}&mode=dark`}>Dark</a>
              </li>
            ))}
          </ul>
        </main>
      </div>
    );
  }
  const mode = one(q.mode) === "dark" ? "dark" : "light";
  const pixels = Number(one(q.pixels)) || undefined;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: boot(mode) }} />
      <ValleyStage clean={option.clean} pixels={pixels} />
      <HomePage />
    </>
  );
}
