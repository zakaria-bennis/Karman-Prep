"use client";
// The home page's music: the arrival theme, under a speaker button just above the light and dark switch
// in the bottom right corner (founder, 2026-12-10). Off until the visitor presses it.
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
