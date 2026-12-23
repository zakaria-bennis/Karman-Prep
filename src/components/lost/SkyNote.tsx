// One screen for when something did not load: a few words on the sky above the clouds, Karman's logo as the way
// home, and what to press. Used by the errors anywhere in the app (app/error.tsx) and by the last resort when
// the root layout itself fails (app/global-error.tsx). Next.js loads those files on every route, so this has its
// own few styles, must never import a stylesheet, and asks for its fonts and picture only when it shows. The
// picture is turned round, left for right, so the dark mountain stands clear of the words;
// a phone shows only its pale side.
import type { ReactNode } from "react";
import { KarmanLogo } from "@/components/shared/KarmanLogo";

/** Where light or dark comes from: the app's own choice, or the device when no layout is there to say. */
type Tone = "app" | "device";

const NIGHT = `--sky:#16213c;--ink:#fff;--still:url(/places/clouds/still-night.webp)`;
const CSS = `
@font-face{font-family:SkySerif;src:url(/mail/young-serif-latin-400-normal.woff2) format("woff2");font-display:swap}
@font-face{font-family:SkySans;font-weight:100 900;src:url(/mail/hanken-grotesk-latin-wght-normal.woff2) format("woff2");font-display:swap}
.sky{--sky:#a9c6da;--ink:#12203a;--still:url(/places/clouds/still-day.webp);position:fixed;inset:0;z-index:70;overflow-y:auto;box-sizing:border-box;padding:clamp(20px,3vw,40px) clamp(20px,4vw,56px);background:var(--sky);color:var(--ink);font:500 18px/1.5 SkySans,system-ui,sans-serif}
:root.dark .sky[data-tone="app"]{${NIGHT}}
@media (prefers-color-scheme:dark){.sky[data-tone="device"]{${NIGHT}}}
.sky::before{content:"";position:fixed;inset:0;z-index:-1;background:var(--still) center/cover no-repeat;transform:scaleX(-1)}
@media (max-aspect-ratio:3/4){.sky::before{background-position:78% center}}
.sky-home{display:inline-flex;align-items:center;min-height:48px;border-radius:12px}
.sky-home .k-logo{height:34px}
.sky main{display:grid;gap:18px;justify-items:start;margin-top:clamp(28px,8vh,84px)}
.sky h1{margin:0;max-width:16ch;font:400 clamp(38px,5vw,68px)/1.06 SkySerif,Georgia,serif;letter-spacing:-.015em;text-wrap:balance}
.sky p{margin:0;max-width:34ch;font-size:clamp(17px,1.4vw,20px);text-wrap:pretty}
.sky-row{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px}
.sky-row>*{display:inline-flex;align-items:center;min-height:52px;box-sizing:border-box;padding:0 26px;border:1.5px solid currentColor;border-radius:999px;background:transparent;color:inherit;font:700 17px/1 SkySans,system-ui,sans-serif;text-decoration:none;cursor:pointer;transition:transform .12s ease-out}
.sky-row>:first-child{border-color:transparent;background:linear-gradient(#ffd36b,#fdbb3f) border-box;color:#231a08}
@media (hover:hover) and (pointer:fine){.sky-row>:first-child:hover{background:linear-gradient(#ffdc85,#ffc65a) border-box}.sky-row>:not(:first-child):hover{background:color-mix(in srgb,currentColor 10%,transparent)}}
.sky-row>:active{transform:scale(.97)}
.sky :focus-visible{outline:3px solid currentColor;outline-offset:3px}
@media (max-height:520px){.sky main{margin-top:12px;gap:12px}.sky h1{font-size:34px}}
@media (prefers-reduced-motion:reduce){.sky-row>*{transition:none}}
`;

export function SkyNote({
  tone,
  title,
  text,
  children,
}: {
  tone: Tone;
  title: string;
  text: string;
  /** What to press. The first is the main button. */
  children: ReactNode;
}) {
  return (
    <div className="sky" data-tone={tone} role="alert">
      <style>{CSS}</style>
      {/* plain links here, never next/link: the page's own code may be what failed */}
      <a className="sky-home" href="/">
        <KarmanLogo tone={tone} />
      </a>
      <main>
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="sky-row">{children}</div>
      </main>
    </div>
  );
}
