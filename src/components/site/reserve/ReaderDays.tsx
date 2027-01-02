"use client";

// A line whose days are marks (dates/reader-day.ts), said in the reader's own time zone; Central until the page is
// open in their browser.
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { sayDays } from "@/lib/dates/reader-day";

export default function ReaderDays({ text }: { text: string | null }) {
  const mounted = useMounted();
  return text ? sayDays(text, mounted ? undefined : "America/Chicago") : null;
}
