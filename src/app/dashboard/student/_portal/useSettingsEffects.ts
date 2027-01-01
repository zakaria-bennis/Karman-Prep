// What the student's settings do outside the Settings page: Reduce motion, and, for a signed-in
// student, saving each change with their account and showing the picture their sign-in has.
import { useUser } from "@clerk/nextjs";
import { useEffect } from "react";
import { STILL_ATTR, setStillChosen, stillChosen } from "@/lib/painting/motion";
import { actionSavePrefs, actionSyncPhoto } from "@/lib/portal/settings-actions";
import { useKeepZone } from "@/components/portal/useKeepZone";
import { dayKeyIn } from "@/lib/daily-ten/day";
import { quizIsUp } from "./play/quizUp";
import { usePortalData } from "./portalData";
import { useFreshPage } from "./useFreshPage";
import { flushSettings, saveSettingsWith, setSetting, type Settings } from "./settingsStore";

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

  // the account follows the time zone the student is in; where it is another day there, the page is read again
  const viewer = data?.viewer;
  const freshPage = useFreshPage();
  useKeepZone(viewer, data?.timeZone, (zone) => {
    const own = data?.today.own?.day;
    if (own && dayKeyIn(new Date(), zone) !== own && !quizIsUp()) freshPage();
  });

  // the picture they sign in with is theirs here too: one set at sign-up, or in the account window, was
  // shown there and on the website while the portal still drew the plain figure (founder's list, L13).
  // Only their own: an admin viewing a student is someone else.
  const { user } = useUser();
  const own = !!viewer && user?.id === viewer && user.hasImage;
  const picture = own ? user.imageUrl : null;
  useEffect(() => {
    if (!picture || s.photo) return;
    actionSyncPhoto({}).then(
      (r) => r.ok && r.photo && setSetting("photo", r.photo),
      () => undefined
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once for each picture
  }, [picture]);

  // Reduce motion is the site's own switch, kept on this device: the account's choice is put on it
  // when the portal opens here. The root's mark is set every time, since nothing else puts it back
  // after a reload, and without it the page's CSS loops would run again.
  useEffect(() => {
    if (stillChosen() !== s.still) setStillChosen(s.still);
    else document.documentElement.toggleAttribute(STILL_ATTR, s.still);
  }, [s.still]);
}
