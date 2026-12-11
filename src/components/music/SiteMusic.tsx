"use client";
// The home page's music: the arrival theme, under a speaker button just above the light and dark switch
// in the bottom right corner (founder, 2026-12-10). On by default and soft, from the visitor's first tap
// (founder, 2026-12-11); the button turns it off.
import { SITE } from "@/lib/marketing/site-copy";
import MusicButton from "./MusicButton";
import { useMusicTrack } from "./useMusic";
import styles from "./music.module.css";

export default function SiteMusic() {
  useMusicTrack("arrival");
  return (
    <MusicButton className={styles.site} labelOff={SITE["music off"]} labelOn={SITE["music on"]} />
  );
}
