/*
 * The page a student's phone opens when it scans the code beside their work (founder, 2026-12-25). It works
 * signed out: the code after the # says whose work it is and which question it is for (check-work/by-phone.ts).
 */
import type { Metadata } from "next";
import { PhonePhoto } from "./PhonePhoto";

export const metadata: Metadata = {
  title: "Photo of your work",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function PhotoPage() {
  return <PhonePhoto />;
}
