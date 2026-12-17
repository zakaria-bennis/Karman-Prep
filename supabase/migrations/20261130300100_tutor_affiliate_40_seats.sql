-- Tutor portal (2026-11-30): an affiliate tutor's code holds up to 40 students, as the tutors page and
-- TUTOR_AFFILIATE_PLAN.maxStudents promise ($199 a month for up to 40). The plan's first migration
-- set 50. New tutors get 40; a tutor still at the old default moves to 40 unless more than 40
-- students are already on their code (nobody is removed).

alter table public.tutor_affiliates alter column seat_limit set default 40;

update public.tutor_affiliates a
   set seat_limit = 40
 where a.seat_limit = 50
   and (select count(*)
          from public.tutor_affiliate_redemptions r
         where r.affiliate_id = a.id
           and r.removed_at is null) <= 40;
