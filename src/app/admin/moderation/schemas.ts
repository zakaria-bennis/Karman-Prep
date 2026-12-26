// What the moderation queue's actions take (actions.ts). Apart from them so they can be unit-tested.
import { z } from "zod";

const uuid = z.string().uuid("That was not found.");

export const messageInput = z.object({ kind: z.enum(["chat", "dm"]), id: uuid });
export const warnInput = z.object({
  userId: uuid,
  reason: z.string().trim().min(3, "Say what they should change.").max(1000, "Keep it shorter."),
  severity: z.enum(["low", "medium", "high"]).default("medium"),
  about: messageInput.optional(),
});
export const pauseInput = z.object({ userId: uuid });
export const senderInput = z.object({ userId: uuid });
