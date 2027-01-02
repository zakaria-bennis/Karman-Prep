-- Undo 20270101093000_tutor_code_join.sql. Publish the code from before it first: the code of today joins a tutor's
-- group through tutor_affiliate_join. The links and the Pro it gave stay. The seat check is again the one of
-- 20261108043000_tutor_affiliate.sql, which does not look at whether the code was replaced.
set lock_timeout = '5s';
DROP FUNCTION IF EXISTS public.tutor_affiliate_join(uuid, uuid, uuid);
CREATE OR REPLACE FUNCTION public.tutor_affiliate_enforce_seat_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_limit smallint;
  v_live  integer;
BEGIN
  IF NEW.removed_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT seat_limit INTO v_limit
    FROM public.tutor_affiliates
   WHERE id = NEW.affiliate_id
     FOR UPDATE;
  IF v_limit IS NULL THEN
    RAISE EXCEPTION 'tutor_affiliate_not_found';
  END IF;

  SELECT count(*) INTO v_live
    FROM public.tutor_affiliate_redemptions
   WHERE affiliate_id = NEW.affiliate_id
     AND removed_at IS NULL;

  IF v_live >= v_limit THEN
    RAISE EXCEPTION 'tutor_affiliate_seat_limit_reached';
  END IF;

  RETURN NEW;
END;
$$;
reset lock_timeout;
