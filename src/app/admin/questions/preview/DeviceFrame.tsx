"use client";

// ============================================================
// DeviceFrame — viewport-constraining wrapper around the
// QuestionPreview render. Lets the admin see how a question
// looks at a phone / tablet / desktop width without resizing
// the actual browser.
//
// The frame is a centered fixed-width column with a subtle
// border + drop shadow that hints at a device chrome. The
// inner content is the unmodified QuestionPreview tree —
// CSS only, no layout swap, so the same component the
// student sees is the one we render here.
//
// "full" width skips the frame entirely (default behavior of
// the old preview page).
// ============================================================

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type DeviceWidth = "mobile" | "tablet" | "desktop" | "full";

const WIDTHS: Record<DeviceWidth, string> = {
  // Tailwind sets these as max-w with arbitrary px values. Numbers
  // match Playwright's mobile-chrome / mobile-safari profile
  // (375 = iPhone 14 width) and SAT prep's most common laptop pair
  // (1440 = MacBook Air baseline, 768 = iPad portrait).
  mobile: "max-w-[375px]",
  tablet: "max-w-[768px]",
  desktop: "max-w-[1440px]",
  full: "max-w-none",
};

export function DeviceFrame({
  width,
  children,
}: {
  width: DeviceWidth;
  children: React.ReactNode;
}) {
  if (width === "full") {
    // Skip the chrome entirely — the inner panel uses the full
    // available column width.
    return <div className="h-full">{children}</div>;
  }
  return (
    <div className="flex h-full w-full justify-center overflow-auto bg-[color-mix(in_srgb,var(--sunk)_40%,transparent)] p-2 sm:p-4">
      <div
        className={cn(
          "w-full overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--line)_70%,transparent)] bg-[color:var(--sunk)] shadow-2xl shadow-black/40",
          WIDTHS[width]
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** The look of the chosen one, as the other tools' tabs have it (.wb-tab). Written on the button itself: the shell
 *  takes the ground and the border off every button, whatever its classes say. */
export const CHOSEN: CSSProperties = {
  color: "var(--ink)",
  background: "color-mix(in srgb, var(--ink) 16%, transparent)",
  boxShadow: "inset 0 0 0 2px var(--ink)",
};

/** Segmented control used in the top toolbar. */
export function DeviceFrameToggle({
  value,
  onChange,
}: {
  value: DeviceWidth;
  onChange: (v: DeviceWidth) => void;
}) {
  const opts: Array<{ value: DeviceWidth; label: string; title: string }> = [
    { value: "mobile", label: "Mobile", title: "Mobile, 375px" },
    { value: "tablet", label: "Tablet", title: "Tablet, 768px" },
    { value: "desktop", label: "Desktop", title: "Desktop, 1440px" },
    { value: "full", label: "Full", title: "Full width" },
  ];
  return (
    <div
      role="group"
      aria-label="Width"
      className="inline-flex items-center rounded-lg border border-[color:var(--line)] bg-[color:var(--card)] p-0.5"
    >
      {opts.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-11 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
              !active &&
                "text-[color:var(--mute)] hover:text-[color:var(--ink)] active:text-[color:var(--ink)]"
            )}
            aria-pressed={active}
            style={active ? CHOSEN : undefined}
            title={o.title}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
