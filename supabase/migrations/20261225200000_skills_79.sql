-- The skill list grows from 72 to 79 (founder, 2026-12-25): 12 new skills, 5 that ended.
--
-- public.skill72_id (20261122010000_question_skills72.sql) is the list question_skills72 accepts. It now
-- takes the site's whole list (src/lib/skills/ids72.ts) and, still, the five skills that ended: every row
-- filed under them stays right until the questions are moved, and the record of who filed a question
-- where (classifier_a, classifier_b, judge) keeps them for good. The site reads an ended id as the skill
-- that carries on for it.
--
-- No row is read or changed. The new list only adds to the old one, so every row there already fits, and
-- NOT VALID says so without reading the table again. New rows are checked as before.
--
-- The site published before this one is not affected: it reads the same rows, all still under old ids.
-- The questions themselves are moved by scripts/bank/move-skills/run.ts, by hand, after the new site is
-- published and with the founder's yes. Safe to run twice.
-- Rollback: supabase/rollbacks/20261225200000_skills_79.down.sql (after the questions are moved back).

set local lock_timeout = '5s';

alter domain public.skill72_id drop constraint if exists skill72_id_check;
alter domain public.skill72_id add constraint skill72_id_check check (value in (
  'rw-main-idea',
  'rw-key-details',
  'rw-evidence-from-a-text',
  'rw-evidence-from-research',
  'rw-reading-tables',
  'rw-reading-graphs',
  'rw-inferring-from-findings',
  'rw-completing-an-argument',
  'rw-precise-word-choice',
  'rw-advanced-vocabulary',
  'rw-meaning-in-context',
  'rw-text-structure',
  'rw-main-purpose',
  'rw-function-of-a-sentence',
  'rw-comparing-two-texts',
  'rw-responding-across-texts',
  'rw-notes-similarities-and-differences',
  'rw-notes-writing-for-a-goal',
  'rw-notes-presenting-a-study',
  'rw-notes-example',
  'rw-transitions-adding-on',
  'rw-transitions-contrast',
  'rw-transitions-cause-and-sequence',
  'rw-transition-placement',
  'rw-sentence-boundaries',
  'rw-essential-and-extra-details',
  'rw-colons-and-dashes',
  'rw-unneeded-punctuation',
  'rw-subject-verb-agreement',
  'rw-verb-forms',
  'rw-verb-tense',
  'rw-pronoun-agreement',
  'rw-plurals-and-possessives',
  'rw-modifier-placement',
  'm-solving-linear-equations',
  'm-number-of-solutions',
  'm-equations-from-words',
  'm-linear-functions',
  'm-meaning-linear',
  'm-slope-and-rate-of-change',
  'm-writing-lines',
  'm-graphs-of-lines',
  'm-parallel-and-perpendicular-lines',
  'm-solving-systems',
  'm-systems-in-context',
  'm-inequalities-from-words',
  'm-linear-inequalities',
  'm-rearranging-formulas',
  'm-expanding-and-factoring',
  'm-exponents-and-radicals',
  'm-radical-and-rational-equations',
  'm-absolute-value',
  'm-solving-quadratics',
  'm-how-many-quadratic',
  'm-graphs-of-quadratics',
  'm-nonlinear-systems',
  'm-exponential-functions',
  'm-exponential-values',
  'm-polynomials',
  'm-meaning-nonlinear',
  'm-functions-and-transformations',
  'm-function-graphs',
  'm-ratios-and-proportions',
  'm-units-and-conversions',
  'm-percentages',
  'm-mean-median-and-spread',
  'm-reading-data-displays',
  'm-scatterplots',
  'm-probability',
  'm-samples-and-margin-of-error',
  'm-area-and-perimeter',
  'm-scaling-shapes',
  'm-volume-and-surface-area',
  'm-lines-and-angles',
  'm-triangles',
  'm-right-triangles',
  'm-trigonometric-ratios',
  'm-circles',
  'm-circle-equations',
  -- ended
  'rw-linking-clauses',
  'rw-lists-and-series',
  'm-rational-expressions',
  'm-studies-and-experiments',
  'm-radians'
)) not valid;
