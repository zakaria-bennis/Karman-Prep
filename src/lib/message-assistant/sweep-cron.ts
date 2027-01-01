import "server-only";
/*
 * The cron's catch-up for the message assistant: any family whose newest message hasn't been
 * read yet gets read and a draft. Off unless MESSAGE_ASSISTANT=on with the AI key. It only
 * writes triage rows and drafts; nothing goes to a family. Never throws.
 */
import { karmanAssistant } from "./ask";
import { isAssistantOn, sweepFamilies } from "./server";

export async function runAssistantSweepNow(): Promise<{ read: number; skipped: number } | null> {
  if (!isAssistantOn()) return null;
  try {
    return await sweepFamilies(karmanAssistant());
  } catch (error) {
    console.error(
      "[message-assistant] sweep failed",
      error instanceof Error ? error.message : error
    );
    return null;
  }
}
