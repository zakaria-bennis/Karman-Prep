"use client";
// Reduce motion, read only once the page is in the browser, so the first drawing matches the server's
// (the server cannot know the device's setting). Framer's MotionConfig in the frame keeps movement out
// of that first moment for anyone who asked for less.
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { useStill } from "@/lib/painting/useStill";

export function useCalm(): boolean {
  const still = useStill();
  return useMounted() && still;
}
