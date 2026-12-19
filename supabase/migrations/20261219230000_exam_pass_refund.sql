-- The Exam pass is removed (founder, 2026-12-19).
--
-- Full-length exams now start on any day, three at most in any 7 days, so the pass that opened an
-- exam outside Saturday has nothing left to open. He chose to take it off the Rewards screen and
-- give any student who holds one the 3,000 coins back.
--
-- A pass was only ever bought through portal_spend at 3,000 coins, which raised portal_rewards.spent
-- by that much. Lowering spent by the same amount for each pass still held is the refund. The key
-- is then taken out of passes. A row whose count is 0 (every pass already used) gets nothing back
-- and only loses the empty key.
--
-- On 2026-12-19 no row held an Exam pass and no sitting had ever been opened with one, so this
-- changes no row today. It is here so the refund is exact if one is bought before this lands.
--
-- Data only: no table, column or function changes. The function exam_start_with_pass stays in the
-- database, uncalled by the new code, because the code live before the next deploy can still call
-- it; it can be dropped in a later migration once that deploy is out.

update public.portal_rewards
   set spent = greatest(spent - 3000 * greatest(coalesce((passes ->> 'Exam pass')::integer, 0), 0), 0),
       passes = passes - 'Exam pass',
       updated_at = now()
 where passes ? 'Exam pass';
