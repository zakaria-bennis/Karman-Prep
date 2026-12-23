// Karman's logo and app icon, drawn inline: no extra request and no flash. The logo's drawing, and the
// rules that give it the light or dark colors, are in lib/brand/logo.ts; the icon's is in
// lib/brand/app-icon.ts.
import { useId } from "react";
import { iconMarkup } from "@/lib/brand/app-icon";
import { logoMarkup, LOGO_VIEWBOX, type LogoTone } from "@/lib/brand/logo";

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

/** The app icon: the fox looking up from the corner of a night sky. The same in light and dark. */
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
  const id = `ki${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      focusable="false"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      dangerouslySetInnerHTML={{ __html: iconMarkup({ id }) }}
    />
  );
}
