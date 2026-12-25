-- "Transition placement", the 73rd skill (founder, 2026-12-25): public.skill72_id now also allows
-- 'rw-transition-placement', so a question can be tagged with it. The 72 before it stay allowed, no row is
-- changed, and no question is moved here (scripts/bank/transition-placement.mjs does that, on the founder's
-- word). The list is src/lib/skills/ids72.ts; src/lib/skills/skill72-domain.test.ts keeps the two the same.
--
-- Safe beside the code that is live before the next deploy: the check only becomes wider, and that code
-- reads and writes the same 72 as before. Runs again without harm.
-- Rollback: supabase/rollbacks/20261225180000_skill72_transition_placement.down.sql
set local lock_timeout = '5s';

do $$
declare
  old record;
begin
  if not exists (
    select 1 from pg_constraint
    where contypid = 'public.skill72_id'::regtype and conname = 'skill72_id_73'
  ) then
    alter domain public.skill72_id add constraint skill72_id_73 check (value in (
      'rw-main-idea',
      'rw-key-details',
      'rw-evidence-from-a-text',
      'rw-evidence-from-research',
      'rw-reading-tables',
      'rw-reading-graphs',
      'rw-completing-an-argument',
      'rw-inferring-from-findings',
      'rw-precise-word-choice',
      'rw-advanced-vocabulary',
      'rw-meaning-in-context',
      'rw-text-structure',
      'rw-main-purpose',
      'rw-function-of-a-sentence',
      'rw-comparing-two-texts',
      'rw-responding-across-texts',
      'rw-notes-similarities-and-differences',
      'rw-notes-presenting-a-study',
      'rw-notes-writing-for-a-goal',
      'rw-transitions-adding-on',
      'rw-transitions-contrast',
      'rw-transitions-cause-and-sequence',
      'rw-sentence-boundaries',
      'rw-linking-clauses',
      'rw-essential-and-extra-details',
      'rw-colons-and-dashes',
      'rw-transition-placement',
      'rw-lists-and-series',
      'rw-unneeded-punctuation',
      'rw-subject-verb-agreement',
      'rw-pronoun-agreement',
      'rw-verb-forms',
      'rw-verb-tense',
      'rw-modifier-placement',
      'rw-plurals-and-possessives',
      'm-solving-linear-equations',
      'm-number-of-solutions',
      'm-equations-from-words',
      'm-slope-and-rate-of-change',
      'm-graphs-of-lines',
      'm-parallel-and-perpendicular-lines',
      'm-linear-functions',
      'm-solving-systems',
      'm-systems-in-context',
      'm-linear-inequalities',
      'm-expanding-and-factoring',
      'm-rational-expressions',
      'm-exponents-and-radicals',
      'm-solving-quadratics',
      'm-graphs-of-quadratics',
      'm-exponential-functions',
      'm-radical-and-rational-equations',
      'm-nonlinear-systems',
      'm-polynomials',
      'm-functions-and-transformations',
      'm-ratios-and-proportions',
      'm-units-and-conversions',
      'm-percentages',
      'm-mean-median-and-spread',
      'm-reading-data-displays',
      'm-scatterplots',
      'm-probability',
      'm-samples-and-margin-of-error',
      'm-studies-and-experiments',
      'm-area-and-perimeter',
      'm-volume-and-surface-area',
      'm-lines-and-angles',
      'm-triangles',
      'm-right-triangles',
      'm-trigonometric-ratios',
      'm-circles',
      'm-circle-equations',
      'm-radians'
    ));
  end if;
  -- the list of 72 goes only now that the wider one stands (Postgres named it, so it is found, not guessed)
  for old in
    select conname from pg_constraint
    where contypid = 'public.skill72_id'::regtype and contype = 'c' and conname <> 'skill72_id_73'
  loop
    execute format('alter domain public.skill72_id drop constraint %I', old.conname);
  end loop;
end
$$;
