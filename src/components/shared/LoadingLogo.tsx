// The loading logo (founder, 2026-12-17: "Yes, build them"; the draft is wait.mp4 in
// Karman-Prep-ops/finish-1217/logo-motion): the letters of Karman's logo take turns with a small,
// calm hop and land back on their straight line. The loading.tsx files draw it over their soft placeholder shapes. It stays out of sight
// for the first 0.7 s, so a quick load never flashes it, and it sits over the page out of the flow, so
// nothing moves when it comes or when the real page replaces it. No script: the delay and the motion are
// CSS (logoMotion.module.css). Under reduced motion it stands still and fades in softly.
//
// `frame` says what stays on screen around it: "portal", the menu (a bar along the phone's foot, a rail
// down the computer's left side) and the title's place at the top of a phone, so the logo sits in the
// middle of the room they leave; "plain", nothing (the quiz's world).
//
// Its sheets are its own, never one a page uses (loading-sheets.test.ts): KarmanLogo carries its rules
// inside the drawing.
import { KarmanLogoLayers, type LogoTone } from "./KarmanLogo";
import m from "./logoMotion.module.css";
import s from "./loadingLogo.module.css";

export function LoadingLogo({
  tone = "portal",
  frame = "portal",
}: {
  tone?: LogoTone;
  frame?: "portal" | "plain";
}) {
  return (
    <div className={s.wait} data-tone={tone} data-frame={frame} role="status" aria-label="Loading">
      <div className={`${m.parts} ${m.hop} ${s.logo}`} aria-hidden="true">
        <KarmanLogoLayers tone={tone} />
      </div>
    </div>
  );
}
