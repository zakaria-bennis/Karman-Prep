"use client";
// The portals' music (student and parent): the night theme in dark mode, the day theme in light mode,
// crossfading when the switch flips (founder, 2026-12-10). Off until the visitor presses the speaker
// button in the top right corner. Silent while a quiz, an exam or the calculator is open (useMusicHush).
import MusicButton from "./MusicButton";
import { useMusicTrack } from "./useMusic";
import styles from "./music.module.css";

const BOTH = ["night", "day"] as const;

export default function PortalMusic({ dark }: { dark: boolean }) {
  useMusicTrack(dark ? "night" : "day", [...BOTH]);
  return (
    <MusicButton className={styles.portal} labelOff="Play music" labelOn="Turn the music off" />
  );
}
