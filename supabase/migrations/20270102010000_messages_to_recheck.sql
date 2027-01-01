-- ============================================================
-- When the AI check on a chat message gives no answer, clean words are delivered and checked later (founder,
-- 2026-12-31: "Deliver words, hold photos"). Every two minutes the site looks for the ones still to be checked
-- (src/lib/moderation/recheck.ts). These two small indexes hold only those, so the look does not read every
-- message ever sent. No table or row changes, and the code before this one is not touched by it. The words are
-- NOT_YET_CHECKED in src/lib/moderation/later.ts.
--
-- To undo: supabase/rollbacks/20270102010000_messages_to_recheck.down.sql
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_chat_messages_to_recheck
  ON public.chat_messages (created_at)
  WHERE moderation_status = 'approved' AND ai_flag_reason = 'Delivered before the AI check';

CREATE INDEX IF NOT EXISTS idx_direct_messages_to_recheck
  ON public.direct_messages (created_at)
  WHERE moderation_status = 'approved' AND ai_flag_reason = 'Delivered before the AI check';
