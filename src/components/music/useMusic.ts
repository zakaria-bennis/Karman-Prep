"use client";
// The React side of the music player (src/lib/music/player.ts).
import { useEffect, useSyncExternalStore } from "react";
import {
  ask,
  getServerState,
  getState,
  hush,
  subscribe,
  type MusicState,
  type Track,
} from "@/lib/music/player";

/** Asks for `track` while the calling component is on the page; `family` is every track it may switch to. */
export function useMusicTrack(track: Track | null, family?: Track[]) {
  const key = family?.join(" ") ?? "";
  useEffect(() => {
    if (!track) return;
    return ask(track, key ? (key.split(" ") as Track[]) : undefined);
  }, [track, key]);
}

/** Keeps the music silent while the calling component is on the page (a quiz, an exam, the calculator). */
export function useMusicHush(active = true) {
  useEffect(() => (active ? hush() : undefined), [active]);
}

export function useMusicState(): MusicState {
  return useSyncExternalStore(subscribe, getState, getServerState);
}
