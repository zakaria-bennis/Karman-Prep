// /dev/descent: the scroll-driven descent, round two of the background options (founder, 2026-12-05).
// The real home page (or a portal screen) sits on top; the page's scroll moves the camera from space
// down into a valley. Nothing here replaces anything on the real pages; production builds return 404.
//
//   ?look=paint|photo           watercolor, or real photographs cut into layers
//   ?time=sunrise|sunset        where the low sun sits
//   ?mode=dark|light            dark (space, then blue hour) is the default
//   ?accent=gold|blue           the accent on buttons in dark mode (light mode keeps its blue)
//   ?screen=home|page|today|quiz|none  the home page, a subpage (Pricing), the student's Today, a
//                               quiz question, or nothing
//                               (the background alone, on a page as tall as the home page)
//   ?stay=journey|page|still|barely   the home page's full descent; a subpage after it (the valley,
//                               scroll moves it a little); the portal still, or barely moving
//   ?still=1                    no motion, as with reduced motion
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomePage from "@/app/(site)/page";
import "@/app/(site)/site-styles";
import Portal from "@/app/dashboard/student/_portal/Shell";
import { paletteCss } from "../backdrops/palette-css";
import type { Palette } from "../backdrops/directions";
import QuizSample from "../backdrops/QuizSample";
import PricingPage from "@/app/(site)/pricing/page";
import Descent, { type Look, type Stay } from "./Descent";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Descent (dev)",
  robots: { index: false, follow: false },
};

const ACCENT = { gold: "#e7cf9a", blue: "#9cc8f5" } as const;

const palette = (dark: boolean, accent: keyof typeof ACCENT): Palette =>
  dark
    ? {
        ground: "#0d1734",
        glass: "rgb(12 18 38 / 0.6)",
        card: "rgb(14 20 40 / 0.86)",
        text: "#f4eee2",
        muted: "#c9c8d8",
        line: "rgb(244 238 226 / 0.16)",
        accent: ACCENT[accent],
        onAccent: "#141a30",
      }
    : {
        ground: "#eef1f5",
        glass: "rgb(250 248 244 / 0.78)",
        card: "#fbf9f5",
        text: "#1d2232",
        muted: "#4e5566",
        line: "rgb(29 34 50 / 0.14)",
        accent: "#2449b8",
        onAccent: "#ffffff",
      };

/** Runs before any of the page's scripts: marks the page, sets the site's own light or dark setting to
 *  match, and keeps today's landscape from getting a WebGL canvas, so it never draws. */
const boot = (mode: string, still: boolean) =>
  `(function(){var d=document.documentElement;d.setAttribute("data-bp","descent");d.setAttribute("data-bp-mode",${JSON.stringify(mode)});${still ? 'd.setAttribute("data-bp-still","");' : ""}try{localStorage.setItem("karman-site-theme",${JSON.stringify(mode)})}catch(e){}var g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){if(/webgl/.test(String(t)))return null;return g.apply(this,arguments)};})();`;

export default async function DescentDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const look: Look = one(q.look) === "photo" ? "photo" : "paint";
  const time = one(q.time) === "sunset" ? "sunset" : "sunrise";
  const mode = one(q.mode) === "light" ? "light" : "dark";
  const accent = one(q.accent) === "blue" ? "blue" : "gold";
  const screen = one(q.screen) || "home";
  const stayQ = one(q.stay) as Stay;
  const stay: Stay = ["journey", "page", "still", "barely"].includes(stayQ)
    ? stayQ
    : screen === "home" || screen === "none"
      ? "journey"
      : screen === "page"
        ? "page"
        : "barely";
  const still = one(q.still) === "1";
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: boot(mode, still) }} />
      <style>{paletteCss(palette(mode === "dark", accent), "descent")}</style>
      {mode === "light" && (
        // the home footer's mist is dark on the live site in both modes, under cream words; this page's
        // light palette makes the words dark, so the mist rising behind them turns pale to match
        <style>{`.ks.lit .ft{--foot-mist:rgb(238 241 245)}`}</style>
      )}
      <Descent look={look} mode={mode} time={time} stay={stay} still={still} />
      {screen === "home" && <HomePage />}
      {screen === "page" && <PricingPage />}
      {screen === "today" && <Portal data={null} />}
      {screen === "quiz" && <QuizSample />}
      {screen === "none" && <div style={{ height: "900vh" }} />}
    </>
  );
}
