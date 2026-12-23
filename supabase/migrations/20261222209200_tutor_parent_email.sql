-- Where an outside tutor's statuses go (founder, 2026-12-22: "send it to the parents in one click"). Karman
-- does not know the parents of a student on a tutor's code, so the tutor types their address once and it is
-- kept on the link between the two. It goes with the link: a removed student's status can no longer be sent.
--
-- Safe beside the code that is live before the next deploy: a new column it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222209200_tutor_parent_email.down.sql
ALTER TABLE public.tutor_affiliate_redemptions
  ADD COLUMN IF NOT EXISTS parent_email text
    CHECK (parent_email IS NULL OR char_length(parent_email) BETWEEN 3 AND 254);

COMMENT ON COLUMN public.tutor_affiliate_redemptions.parent_email
  IS 'The parents'' address the tutor typed, for the status email. Read and written by the server only.';
