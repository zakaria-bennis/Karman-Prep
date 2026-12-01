-- ============================================================
-- School homework on the 72 skills (2026-11-29)
--
-- Teachers now assign one of the 72 skills the student portal uses (src/lib/skills/ids72.ts)
-- instead of an old sub-skill or catalog skill. This rewrites the skill practice assignments
-- made before that change: each old id becomes the one of the 72 the bridge files it under
-- (src/lib/school/skills72.ts, target72; the list below was generated from it), and the title
-- becomes "Practice: " and that skill's name, so teacher and student see the same words.
--
-- Rows already on the 72, Domain quizzes, full-length tests and any id not in the list are left
-- as they are. Safe to run twice. The app reads old and new ids alike, so it works before and
-- after this runs.
--
-- Before anything is rewritten, the old id and title of exactly the rows this changes are copied to
-- school_assignments_skills72_backup, so a teacher's own title can be put back if needed. The copy
-- and the rewrite are one statement, so they see the same rows.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.school_assignments_skills72_backup (
  id uuid PRIMARY KEY,
  target_id text NOT NULL,
  title text,
  backed_up_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.school_assignments_skills72_backup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_assignments_skills72_backup FROM anon, authenticated;

WITH map (old_id, new_id, name) AS (
  VALUES
  ('ma-skill-area-and-volume', 'm-area-and-perimeter', 'Area and perimeter'),
  ('ma-skill-area-and-volume--area', 'm-area-and-perimeter', 'Area and perimeter'),
  ('ma-skill-area-and-volume--scale', 'm-area-and-perimeter', 'Area and perimeter'),
  ('ma-skill-area-and-volume--volume', 'm-volume-and-surface-area', 'Volume and surface area'),
  ('ma-skill-circles', 'm-circles', 'Circle theorems'),
  ('ma-skill-circles--equation', 'm-circle-equations', 'Circle equations'),
  ('ma-skill-circles--measure', 'm-circles', 'Circle theorems'),
  ('ma-skill-equivalent-expressions', 'm-expanding-and-factoring', 'Factoring and expanding expressions'),
  ('ma-skill-equivalent-expressions--factor', 'm-expanding-and-factoring', 'Factoring and expanding expressions'),
  ('ma-skill-equivalent-expressions--poly', 'm-exponents-and-radicals', 'Radicals and rational exponents'),
  ('ma-skill-equivalent-expressions--rational', 'm-rational-expressions', 'Operations with rational expressions'),
  ('ma-skill-evaluating-statistical-claims-observational-studies-and-experiments', 'm-studies-and-experiments', 'Evaluating statistical claims'),
  ('ma-skill-inference-from-sample-statistics-and-margin-of-error', 'm-samples-and-margin-of-error', 'Samples and margin of error'),
  ('ma-skill-linear-equations-in-one-variable', 'm-solving-linear-equations', 'Linear equations in one variable'),
  ('ma-skill-linear-equations-in-one-variable--count', 'm-number-of-solutions', 'Number of solutions to a linear equation'),
  ('ma-skill-linear-equations-in-one-variable--expression', 'm-solving-linear-equations', 'Linear equations in one variable'),
  ('ma-skill-linear-equations-in-one-variable--solve', 'm-solving-linear-equations', 'Linear equations in one variable'),
  ('ma-skill-linear-equations-in-one-variable--story', 'm-equations-from-words', 'Linear equation word problems'),
  ('ma-skill-linear-equations-in-two-variables', 'm-equations-from-words', 'Linear equation word problems'),
  ('ma-skill-linear-equations-in-two-variables--context', 'm-slope-and-rate-of-change', 'Slope and rate of change'),
  ('ma-skill-linear-equations-in-two-variables--graph', 'm-graphs-of-lines', 'Graphs of linear equations'),
  ('ma-skill-linear-equations-in-two-variables--parallel', 'm-parallel-and-perpendicular-lines', 'Parallel and perpendicular lines'),
  ('ma-skill-linear-equations-in-two-variables--write', 'm-equations-from-words', 'Linear equation word problems'),
  ('ma-skill-linear-functions', 'm-slope-and-rate-of-change', 'Slope and rate of change'),
  ('ma-skill-linear-functions--evaluate', 'm-linear-functions', 'Linear functions'),
  ('ma-skill-linear-functions--graph', 'm-graphs-of-lines', 'Graphs of linear equations'),
  ('ma-skill-linear-functions--slope', 'm-slope-and-rate-of-change', 'Slope and rate of change'),
  ('ma-skill-linear-inequalities-in-one-or-two-variables', 'm-linear-inequalities', 'Linear inequalities'),
  ('ma-skill-linear-inequalities-in-one-or-two-variables--graph', 'm-linear-inequalities', 'Linear inequalities'),
  ('ma-skill-linear-inequalities-in-one-or-two-variables--solve', 'm-linear-inequalities', 'Linear inequalities'),
  ('ma-skill-linear-inequalities-in-one-or-two-variables--story', 'm-linear-inequalities', 'Linear inequalities'),
  ('ma-skill-lines-angles-and-triangles', 'm-lines-and-angles', 'Lines and angles'),
  ('ma-skill-lines-angles-and-triangles--angles', 'm-triangles', 'Triangles'),
  ('ma-skill-lines-angles-and-triangles--parallel', 'm-lines-and-angles', 'Lines and angles'),
  ('ma-skill-lines-angles-and-triangles--similar', 'm-triangles', 'Triangles'),
  ('ma-skill-nonlinear-equations-in-one-variable-and-systems-of-equations-in-two-variables', 'm-solving-quadratics', 'Solving quadratic equations'),
  ('ma-skill-nonlinear-equations-in-one-variable-and-systems-of-equations-in-two-variables--count', 'm-solving-quadratics', 'Solving quadratic equations'),
  ('ma-skill-nonlinear-equations-in-one-variable-and-systems-of-equations-in-two-variables--quadratic', 'm-solving-quadratics', 'Solving quadratic equations'),
  ('ma-skill-nonlinear-equations-in-one-variable-and-systems-of-equations-in-two-variables--radical', 'm-radical-and-rational-equations', 'Radical and rational equations'),
  ('ma-skill-nonlinear-equations-in-one-variable-and-systems-of-equations-in-two-variables--rational', 'm-radical-and-rational-equations', 'Radical and rational equations'),
  ('ma-skill-nonlinear-equations-in-one-variable-and-systems-of-equations-in-two-variables--system', 'm-nonlinear-systems', 'Linear and quadratic systems'),
  ('ma-skill-nonlinear-functions', 'm-graphs-of-quadratics', 'Quadratic graphs'),
  ('ma-skill-nonlinear-functions--exponential', 'm-exponential-functions', 'Exponential functions'),
  ('ma-skill-nonlinear-functions--quadratic', 'm-graphs-of-quadratics', 'Quadratic graphs'),
  ('ma-skill-nonlinear-functions--rules', 'm-functions-and-transformations', 'Functions and transformations'),
  ('ma-skill-nonlinear-functions--zeros', 'm-polynomials', 'Polynomial functions and graphs'),
  ('ma-skill-one-variable-data-distributions-and-measures-of-center-and-spread', 'm-mean-median-and-spread', 'Center and spread of data'),
  ('ma-skill-one-variable-data-distributions-and-measures-of-center-and-spread--center', 'm-mean-median-and-spread', 'Center and spread of data'),
  ('ma-skill-one-variable-data-distributions-and-measures-of-center-and-spread--read', 'm-reading-data-displays', 'Data representations'),
  ('ma-skill-one-variable-data-distributions-and-measures-of-center-and-spread--spread', 'm-mean-median-and-spread', 'Center and spread of data'),
  ('ma-skill-percentages', 'm-percentages', 'Percentages'),
  ('ma-skill-percentages--change', 'm-percentages', 'Percentages'),
  ('ma-skill-percentages--of', 'm-percentages', 'Percentages'),
  ('ma-skill-probability-and-conditional-probability', 'm-probability', 'Probability'),
  ('ma-skill-ratios-rates-proportional-relationships-and-units', 'm-ratios-and-proportions', 'Ratios, rates, and proportions'),
  ('ma-skill-ratios-rates-proportional-relationships-and-units--convert', 'm-units-and-conversions', 'Unit conversion'),
  ('ma-skill-ratios-rates-proportional-relationships-and-units--rate', 'm-units-and-conversions', 'Unit conversion'),
  ('ma-skill-ratios-rates-proportional-relationships-and-units--ratio', 'm-ratios-and-proportions', 'Ratios, rates, and proportions'),
  ('ma-skill-right-triangles-and-trigonometry', 'm-right-triangles', 'Right triangles'),
  ('ma-skill-right-triangles-and-trigonometry--pythagoras', 'm-right-triangles', 'Right triangles'),
  ('ma-skill-right-triangles-and-trigonometry--trig', 'm-trigonometric-ratios', 'Right triangle trigonometry'),
  ('ma-skill-systems-of-two-linear-equations-in-two-variables', 'm-solving-systems', 'Systems of linear equations'),
  ('ma-skill-systems-of-two-linear-equations-in-two-variables--count', 'm-systems-in-context', 'Systems of linear equations word problems'),
  ('ma-skill-systems-of-two-linear-equations-in-two-variables--solve', 'm-solving-systems', 'Systems of linear equations'),
  ('ma-skill-systems-of-two-linear-equations-in-two-variables--story', 'm-systems-in-context', 'Systems of linear equations word problems'),
  ('ma-skill-two-variable-data-models-and-scatterplots', 'm-scatterplots', 'Scatterplots'),
  ('ma-skill-two-variable-data-models-and-scatterplots--fit', 'm-scatterplots', 'Scatterplots'),
  ('ma-skill-two-variable-data-models-and-scatterplots--models', 'm-scatterplots', 'Scatterplots'),
  ('rw-skill-central-ideas-and-details', 'rw-main-idea', 'Central ideas'),
  ('rw-skill-central-ideas-and-details--detail', 'rw-key-details', 'Supporting details'),
  ('rw-skill-central-ideas-and-details--literary', 'rw-key-details', 'Supporting details'),
  ('rw-skill-central-ideas-and-details--main', 'rw-main-idea', 'Central ideas'),
  ('rw-skill-colons-and-dashes-introducing-explanations-or-lists', 'rw-colons-and-dashes', 'Colons and dashes'),
  ('rw-skill-command-of-evidence', 'rw-evidence-from-a-text', 'Textual evidence: quotations'),
  ('rw-skill-command-of-evidence--claim', 'rw-evidence-from-research', 'Textual evidence: research'),
  ('rw-skill-command-of-evidence--data', 'rw-reading-tables', 'Quantitative evidence: tables'),
  ('rw-skill-command-of-evidence--quote', 'rw-evidence-from-a-text', 'Textual evidence: quotations'),
  ('rw-skill-cross-text-connections', 'rw-comparing-two-texts', 'Cross-text connections: comparing'),
  ('rw-skill-cross-text-connections--compare', 'rw-comparing-two-texts', 'Cross-text connections: comparing'),
  ('rw-skill-cross-text-connections--respond', 'rw-responding-across-texts', 'Cross-text connections: responding'),
  ('rw-skill-essential-versus-nonessential-information-including-names-and-titles', 'rw-essential-and-extra-details', 'Nonessential elements'),
  ('rw-skill-finite-versus-nonfinite-verb-forms', 'rw-verb-forms', 'Verb forms'),
  ('rw-skill-inferences', 'rw-completing-an-argument', 'Inferences: completing an argument'),
  ('rw-skill-inferences--complete', 'rw-completing-an-argument', 'Inferences: completing an argument'),
  ('rw-skill-inferences--data', 'rw-inferring-from-findings', 'Inferences: research findings'),
  ('rw-skill-joining-main-and-dependent-clauses', 'rw-linking-clauses', 'Linking clauses'),
  ('rw-skill-lists-and-series', 'rw-lists-and-series', 'Items in a series'),
  ('rw-skill-modifier-placement', 'rw-modifier-placement', 'Subject-modifier placement'),
  ('rw-skill-plurals-possessives-and-contractions', 'rw-plurals-and-possessives', 'Plurals and possessives'),
  ('rw-skill-pronoun-antecedent-agreement', 'rw-pronoun-agreement', 'Pronoun-antecedent agreement'),
  ('rw-skill-rhetorical-synthesis', 'rw-notes-similarities-and-differences', 'Rhetorical synthesis: similarities and differences'),
  ('rw-skill-rhetorical-synthesis--audience', 'rw-notes-writing-for-a-goal', 'Rhetorical synthesis: meeting a goal'),
  ('rw-skill-rhetorical-synthesis--compare', 'rw-notes-similarities-and-differences', 'Rhetorical synthesis: similarities and differences'),
  ('rw-skill-rhetorical-synthesis--detail', 'rw-notes-presenting-a-study', 'Rhetorical synthesis: presenting a study'),
  ('rw-skill-rhetorical-synthesis--emphasize', 'rw-notes-writing-for-a-goal', 'Rhetorical synthesis: meeting a goal'),
  ('rw-skill-rhetorical-synthesis--example', 'rw-notes-writing-for-a-goal', 'Rhetorical synthesis: meeting a goal'),
  ('rw-skill-rhetorical-synthesis--explain', 'rw-notes-presenting-a-study', 'Rhetorical synthesis: presenting a study'),
  ('rw-skill-rhetorical-synthesis--generalize', 'rw-notes-writing-for-a-goal', 'Rhetorical synthesis: meeting a goal'),
  ('rw-skill-sentence-boundaries-and-joining-independent-clauses', 'rw-sentence-boundaries', 'Boundaries: sentences'),
  ('rw-skill-subject-verb-agreement', 'rw-subject-verb-agreement', 'Subject-verb agreement'),
  ('rw-skill-text-structure-and-purpose', 'rw-text-structure', 'Text structure'),
  ('rw-skill-text-structure-and-purpose--purpose', 'rw-main-purpose', 'Purpose of a text'),
  ('rw-skill-text-structure-and-purpose--structure', 'rw-text-structure', 'Text structure'),
  ('rw-skill-text-structure-and-purpose--underlined', 'rw-function-of-a-sentence', 'Function of a sentence'),
  ('rw-skill-transitions', 'rw-transitions-adding-on', 'Transitions: addition'),
  ('rw-skill-transitions--addition', 'rw-transitions-adding-on', 'Transitions: addition'),
  ('rw-skill-transitions--cause', 'rw-transitions-cause-and-sequence', 'Transitions: cause and sequence'),
  ('rw-skill-transitions--clarify', 'rw-transitions-adding-on', 'Transitions: addition'),
  ('rw-skill-transitions--contrast', 'rw-transitions-contrast', 'Transitions: contrast'),
  ('rw-skill-transitions--example', 'rw-transitions-adding-on', 'Transitions: addition'),
  ('rw-skill-transitions--sequence', 'rw-transitions-cause-and-sequence', 'Transitions: cause and sequence'),
  ('rw-skill-unnecessary-punctuation-within-a-sentence', 'rw-unneeded-punctuation', 'Unnecessary punctuation'),
  ('rw-skill-verb-tense-and-aspect', 'rw-verb-tense', 'Verb tense'),
  ('rw-skill-words-in-context', 'rw-precise-word-choice', 'Words in context: precise word'),
  ('rw-skill-words-in-context--meaning', 'rw-advanced-vocabulary', 'Words in context: advanced vocabulary'),
  ('rw-skill-words-in-context--precise', 'rw-precise-word-choice', 'Words in context: precise word')
),
backup AS (
  INSERT INTO public.school_assignments_skills72_backup (id, target_id, title)
  SELECT a.id, a.target_id, a.title
  FROM public.school_assignments AS a
  JOIN map ON map.old_id = a.target_id
  WHERE a.kind = 'skill_practice'
  ON CONFLICT (id) DO NOTHING
)
UPDATE public.school_assignments AS a
SET target_id = map.new_id,
    title = 'Practice: ' || map.name
FROM map
WHERE a.kind = 'skill_practice'
  AND a.target_id = map.old_id;
