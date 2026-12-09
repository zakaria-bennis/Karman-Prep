// /dev/footage: the filmed descent (founder, 2026-12-08, "option 1": real footage played as the visitor
// scrolls). Space in dark mode, the upper air in light mode, down through the cloud into a valley at
// sunrise. The real home page sits on top. Nothing here replaces anything on the real pages; production
// builds return 404. Clip sources and licences: public/dev/footage/CREDITS.md.
//
//   ?mode=dark|light          dark (space first) is the default
//   ?screen=home|portal|none  the home page, a stand-in portal screen on the resting valley frame, or the
//                             background alone on a page as tall as the home page
//   ?still=1                  no motion, as with reduced motion
//   ?probe=1                  the frame timing, written on screen (for the iPhone simulator)
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomePage from "@/app/(site)/page";
import "@/app/(site)/site-styles";
import manifest from "../../../../public/dev/footage/manifest.json";
import Footage from "./Footage";
import PortalSample from "./PortalSample";
import "./footage.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Footage (dev)",
  robots: { index: false, follow: false },
};

/** Runs before any of the page's scripts: sets the site's own light or dark setting to match, and keeps
 *  today's landscape from getting a WebGL canvas, so it never draws over the footage. */
const boot = (mode: string) =>
  `(function(){var d=document.documentElement;d.setAttribute("data-ft",${JSON.stringify(mode)});try{localStorage.setItem("karman-site-theme",${JSON.stringify(mode)})}catch(e){}var g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){if(/webgl/.test(String(t)))return null;return g.apply(this,arguments)};})();`;

/** The site's own grounds go clear so the footage shows; words keep the site's colours. The footer's
 *  words are cream in both modes, so in light mode (a bright sky at the end) dusk rises behind them. */
const CLEAR = `html[data-ft]{background:#0b0f1a}html[data-ft] body{background:transparent}html[data-ft] .stage.flight{display:none}html[data-ft] .ks.lit[data-mode]{background:transparent}html[data-ft="light"] .ks .ft{background:linear-gradient(to bottom,rgb(12 16 28/0),rgb(12 16 28/.72) 18%)}`;

export default async function FootageDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const screen = one(q.screen) || "home";
  // the portal is always dark (founder, 2026-11-18)
  const mode = screen === "portal" || one(q.mode) !== "light" ? "dark" : "light";
  const still = one(q.still) === "1";
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: boot(mode) }} />
      <style>{CLEAR}</style>
      <Footage
        mode={mode}
        stay={screen === "portal" ? "rest" : "journey"}
        still={still}
        counts={{ dark: manifest.dark, light: manifest.light }}
        probe={one(q.probe) === "1"}
      />
      {screen === "home" && <HomePage />}
      {screen === "portal" && <PortalSample />}
      {screen === "none" && <div style={{ height: "900vh" }} />}
    </>
  );
}
