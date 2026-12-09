"use client";

// The Daily 10's picture of today (DailyStart.tsx): one moment of the filmed descent, a different one every
// day, dealt from the date, from the sea of cloud down to the valley. The window itself is WorldWindow.tsx.
import { WorldWindow } from "./WorldWindow";

export function DailyWorld({ day }: { day: Date }) {
  const seed = day.getFullYear() * 400 + day.getMonth() * 32 + day.getDate();
  return <WorldWindow at={0.45 + (seed % 56) / 100} />;
}
