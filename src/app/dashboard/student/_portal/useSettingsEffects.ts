// What the student's settings do outside the Settings page: Reduce motion, and, for a signed-in
// student, saving each change with their account.
import { useEffect } from "react";
import { STILL_ATTR, setStillChosen, stillChosen } from "@/lib/painting/motion";
import { actionKeepTimeZone, actionSavePrefs } from "@/lib/portal/settings-actions";
import { usePortalData } from "./portalData";
import { flushSettings, saveSettingsWith, type Settings } from "./settingsStore";

export function useSettingsEffects(s: Settings) {
  const data = usePortalData();
  const real = data !== null;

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

  // the account learns which time zone the student is in, once in each browser
  const viewer = data?.viewer;
  useEffect(() => {
    if (!viewer) return;
    const key = `karman-zone:${viewer}`;
    try {
      if (localStorage.getItem(key)) return;
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      actionKeepTimeZone(zone).then(
        (r) => r.ok && localStorage.setItem(key, zone),
        () => undefined
      );
    } catch {
      /* storage blocked: the next visit tries again */
    }
  }, [viewer]);

  // Reduce motion is the site's own switch, kept on this device: the account's choice is put on it
  // when the portal opens here. The root's mark is set every time, since nothing else puts it back
  // after a reload, and without it the page's CSS loops would run again.
  useEffect(() => {
    if (stillChosen() !== s.still) setStillChosen(s.still);
    else document.documentElement.toggleAttribute(STILL_ATTR, s.still);
  }, [s.still]);
}
