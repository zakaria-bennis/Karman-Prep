// /dev/backdrops: the background and palette options round (founder, 2026-12-05). Shows one direction
// behind one real screen, with the real components on top. Nothing here replaces anything on the real
// pages; production builds return 404.
//
//   ?bg=live|ink|earth|clouds|wash|window      the direction (live = today's landscape, for comparison)
//   ?screen=home|today|quiz|palette            the public home page, the student's Today (Cohort's
//                                              Homework page), a quiz question, or the palette card
//   ?mode=dark|light                           dark is the default
//   ?still=1                                   no motion (as with reduced motion)
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomePage from "@/app/(site)/page";
import "@/app/(site)/site-styles";
import Portal from "@/app/dashboard/student/_portal/Shell";
import Backdrop from "./Backdrop";
import { DIRECTIONS, type Kind } from "./directions";
import PaletteCard from "./PaletteCard";
import QuizSample from "./QuizSample";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Backgrounds (dev)",
  robots: { index: false, follow: false },
};

const KINDS: Kind[] = ["live", ...DIRECTIONS.map((d) => d.kind)];

/** Runs before any of the page's scripts: marks the page with its direction and, unless it is the live
 *  one, keeps today's landscape (and the portal's drawn hero scenes) from getting a WebGL canvas, so they
 *  never draw and the direction is measured alone. */
const stopLive = (kind: Kind, mode: string, still: boolean) =>
  `(function(){var d=document.documentElement;d.setAttribute("data-bp",${JSON.stringify(kind)});d.setAttribute("data-bp-mode",${JSON.stringify(mode)});${still ? 'd.setAttribute("data-bp-still","");' : ""}if(${JSON.stringify(kind)}==="live")return;var g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){if(/webgl/.test(String(t))&&!this.closest(".bp-stage"))return null;return g.apply(this,arguments)};})();`;

export default async function BackdropsDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const kind = (KINDS.includes(one(q.bg) as Kind) ? one(q.bg) : "ink") as Kind;
  const screen = one(q.screen) || "home";
  const mode = one(q.mode) === "light" ? "light" : "dark";
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: stopLive(kind, mode, one(q.still) === "1") }} />
      <Backdrop kind={kind} mode={mode} />
      {screen === "home" && <HomePage />}
      {screen === "today" && <Portal data={null} />}
      {screen === "quiz" && <QuizSample />}
      {screen === "palette" && <PaletteCard kind={kind} />}
    </>
  );
}
