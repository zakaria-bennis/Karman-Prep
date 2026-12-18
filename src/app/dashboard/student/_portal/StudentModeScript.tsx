"use client";

import { useServerPass } from "@/components/portal-kit/KeptModeScript";
import { savedModeScript } from "@/lib/themes/portal-mode";

/**
 * The student's own light or dark (from the account) on the page before the first paint, so the
 * loading frame and the portal wear the same one (portal-mode.ts, savedModeScript). Drawn by the student
 * layout ahead of the page; on a move inside the portal the layout stays and the portal's useMode keeps
 * the page in step, so it is left out of anything first drawn in the browser.
 */
export function StudentModeScript({ dark }: { dark: boolean }) {
  const serverPass = useServerPass();
  if (!serverPass) return null;
  return <script dangerouslySetInnerHTML={{ __html: savedModeScript(dark) }} />;
}
