import type { Metadata } from "next";
import DailyChallenge from "@/components/learn/DailyChallenge";
import DailyLearningHub from "@/components/learn/daily/DailyLearningHub";
import DailyWordLab from "@/components/vocabulary/DailyWordLab";
import Flashcards from "@/components/vocabulary/Flashcards";
import { loadDailySlot } from "@/lib/daily-challenge/server";

export const metadata: Metadata = { title: "Daily practice" };
export const dynamic = "force-dynamic";

export default async function DailyPracticePage() {
  const asOf = new Date();
  // the same two questions for every visitor and every plan, read at the same time
  const [math, reading] = await Promise.all([
    loadDailySlot("math", asOf),
    loadDailySlot("reading", asOf),
  ]);
  return (
    <DailyLearningHub
      challenge={<DailyChallenge math={math} reading={reading} />}
      vocabulary={<DailyWordLab />}
      wordParts={<Flashcards />}
    />
  );
}
