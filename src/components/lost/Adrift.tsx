// The one screen for a page that isn't there and a page that failed: night, Karman's logo, a line or two of
// words and the way on, with the fox adrift in his spacesuit above them (scene.tsx). It carries its own
// styles and imports no stylesheet, because the root not-found and error screens are part of every route.
//   (site)/not-found.tsx: an address that doesn't exist, drawn whole on the server
//   app/not-found.tsx: a missing page inside the app, through LateAdrift.tsx
//   app/error.tsx and app/global-error.tsx: a page, or the frame around it, that failed, the same way
import type { ReactNode } from "react";
import { KarmanLogo } from "@/components/shared/KarmanLogo";

/* Before the stars arrive (or if they never do) the screen is plain night, so the words read at once. The
   fox's room is kept from the start, so nothing moves when he comes. */
const CSS = `
.sp{position:fixed;inset:0;z-index:70;overflow:hidden;background:radial-gradient(120% 90% at 70% 110%,#27305f 0%,#141a3c 38%,#080b1c 72%,#04050f 100%);color:#f4f1e8;font-family:var(--font-hanken),system-ui,sans-serif}
.sp-home{position:absolute;z-index:2;left:clamp(16px,4vw,48px);top:clamp(14px,3vw,34px);display:inline-flex;align-items:center;min-height:48px;padding:0 14px;border-radius:999px;text-decoration:none;transition:background .25s ease,transform .2s ease}
@media (hover:hover){a.sp-home:hover{background:rgba(244,241,232,.12)}}
a.sp-home:active{transform:scale(.96)}
.sp-home .k-logo{height:34px}
.sp-home:focus-visible{outline:3px solid #e7cf9a;outline-offset:3px}
.sp main{position:absolute;inset:0;overflow:hidden auto;display:grid;align-content:center;justify-items:center;gap:clamp(10px,2vh,18px);padding:72px 20px 32px;text-align:center}
.sp-room{width:clamp(150px,min(36vh,52vw),330px);aspect-ratio:220/250}
.sp h1{margin:0;font:400 clamp(34px,6vw,72px)/1.05 var(--font-young-serif),Georgia,serif;letter-spacing:-0.015em;text-wrap:balance}
.sp[role="alert"] h1{font-size:clamp(34px,4.6vw,56px)}
.sp main p{margin:0;font-size:clamp(17px,1.6vw,21px);line-height:1.5;font-weight:500;color:#c9cde0;text-wrap:pretty}
.sp-ways{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:8px}
.sp-go{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border-radius:999px;border:1.5px solid #f4f1e8;background:transparent;color:#f4f1e8;text-decoration:none;font:600 17px/1 var(--font-hanken),system-ui,sans-serif;cursor:pointer;transition:background .2s ease,transform .12s ease-out}
@media (hover:hover){.sp-go:hover{background:rgba(244,241,232,.12)}}
.sp-go:active{transform:scale(.97)}
.sp-go:focus-visible{outline:3px solid #e7cf9a;outline-offset:3px}
@media (max-width:640px){.sp main{align-content:start;padding-top:17svh}}
@media (max-width:640px) and (max-height:620px){.sp main{padding-top:72px}.sp-room{width:130px}}
@media (max-height:520px){.sp-room{width:130px}.sp h1,.sp[role="alert"] h1{font-size:30px}.sp main{padding-top:60px}}
@media (prefers-reduced-motion:reduce){.sp *{animation:none!important;transition:none!important}}
.sp[data-still] *{animation:none!important}
`;

export interface AdriftWords {
  title: string;
  text: string;
  /** The logo as the way home, named for a screen reader. Left out, it is only the logo (no connection:
   *  the link would fail too). */
  home?: string;
  /** Read out the moment it shows: a page that failed, not one that was never there. */
  alert?: boolean;
  /** The ways on: links and buttons with the class "sp-go". */
  children: ReactNode;
}

export default function Adrift({
  title,
  text,
  home,
  alert,
  children,
  sky,
  fox,
  still,
  className = "",
}: AdriftWords & { sky: ReactNode; fox: ReactNode; still?: boolean; className?: string }) {
  const logo = <KarmanLogo tone="dark" />;
  return (
    <div
      className={`sp ${className}`}
      role={alert ? "alert" : undefined}
      data-still={still ? "" : undefined}
    >
      <style>{CSS}</style>
      {sky}
      {/* plain links throughout: a full page load, in case the page's own code is what failed */}
      {home ? (
        <a className="sp-home" href="/" aria-label={home}>
          {logo}
        </a>
      ) : (
        <span className="sp-home">{logo}</span>
      )}
      <main>
        <div className="sp-room">{fox}</div>
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="sp-ways">{children}</div>
      </main>
    </div>
  );
}

/** The same night with nothing on it: while a page older than the server reloads itself. */
export function Night() {
  return (
    <div className="sp">
      <style>{CSS}</style>
    </div>
  );
}
