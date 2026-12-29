// Karman's logo and app icon (founder's pick, 2026-12-17), drawn inline: no extra request and no
// flash. The drawing, and the rules that give it the light or dark colors, are in lib/brand/logo.ts.
import { useId } from "react";
import {
  iconMarkup,
  logoLayers,
  logoMarkup,
  LOGO_STYLE,
  LOGO_VIEWBOX,
  type LogoLayer,
  type LogoTone,
} from "@/lib/brand/logo";

export type { LogoTone };

/** The word "karman" with the fox's head, named "Karman" for screen readers. Size it with CSS
 *  (height; the width follows). */
export function KarmanLogo({ tone, className }: { tone: LogoTone; className?: string }) {
  const id = `kl${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      className={className ? `k-logo ${className}` : "k-logo"}
      data-tone={tone}
      viewBox={LOGO_VIEWBOX}
      role="img"
      aria-label="Karman"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: logoMarkup(id) }}
    />
  );
}

/** The logo in layers, for motion: each piece (data-part) is an element of its own, so the graphics card
 *  moves it while the page is still loading (logoMotion.module.css has the places they turn about). Lay it
 *  in a box with the logo's shape, hidden from screen readers. */
export function KarmanLogoLayers({ tone }: { tone: LogoTone }) {
  const id = `kl${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const draw = ({ part, markup, inside }: LogoLayer) => (
    <span key={part} data-part={part}>
      {inside?.map(draw)}
      <svg
        className="k-logo"
        data-tone={tone}
        viewBox={LOGO_VIEWBOX}
        focusable="false"
        dangerouslySetInnerHTML={{ __html: markup }}
      />
    </span>
  );
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: LOGO_STYLE }} />
      {logoLayers(id).map(draw)}
    </>
  );
}

/** The app icon: the fox's head on a yellow rounded square. The same in light and dark. */
export function KarmanIcon({
  size,
  className,
  label,
}: {
  size: number;
  className?: string;
  /** A name for screen readers; leave it out where the icon sits beside its own label. */
  label?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      focusable="false"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      dangerouslySetInnerHTML={{ __html: iconMarkup() }}
    />
  );
}
