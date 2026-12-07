// What the student's settings do outside the Settings page: Reduce motion, and, for a signed-in
// student, saving each change with their account.
import { useEffect } from "react";
import { STILL_ATTR, setStillChosen, stillChosen } from "@/lib/painting/motion";
import { actionSavePrefs } from "@/lib/portal/settings-actions";
import { usePortalData } from "./portalData";
import { flushSettings, saveSettingsWith, type Settings } from "./settingsStore";

export function useSettingsEffects(s: Settings) {
  const real = usePortalData() !== null;

  // a signed-in student's changes go to their account, and whatever is waiting is sent when the page
  // is hidden or left
  useEffect(() => {
    if (!real) return;
    saveSettingsWith((patch) => actionSavePrefs({ patch }));
    const hidden = () => document.visibilityState === "hidden" && flushSettings();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", flushSettings);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", flushSettings);
      saveSettingsWith(null);
    };
  }, [real]);

  // Reduce motion is the site's own switch, kept on this device: the account's choice is put on it
  // when the portal opens here. The root's mark is set every time, since nothing else puts it back
  // after a reload, and without it the page's CSS loops would run again.
  useEffect(() => {
    if (stillChosen() !== s.still) setStillChosen(s.still);
    else document.documentElement.toggleAttribute(STILL_ATTR, s.still);
  }, [s.still]);
}
