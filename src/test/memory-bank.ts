// A made-up question bank in the shape the database keeps it (quiz_questions with answer_choices,
// answer_key_entries with reviewed evidence, question_skills72 tags), every question passing the real
// admission checks, for memory-supabase.ts. Sizes are set near the real bank's so a flow's bytes mean
// something: a passage and explanations per question, the row's other columns (about seventy in
// production, most of them short or null), and reviewed evidence of the shape the pipeline writes (the
// fields catalog-question-scope.ts reads, about 1.3 KB, as the generator's evidenceFor writes too)
// with `evidenceKb` more of the reviewer's other material. The default of 1 KB puts a key row near
// 2.5 KB: the answer key table measured about 103 MB for about 40,000 rows on 2026-11-22
// (20261122010100_answer_key_skill_index.sql), indexes included. (It was padded to 6 KB before.)
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { QuizQuestionWithChoices } from "@/types/quiz";

type Row = Record<string, unknown>;

const hex = (n: number, width = 12) => n.toString(16).padStart(width, "0");
/** A uuid spread over the whole range as the store's random ones are (a sample that starts at a
 *  random uuid then finds about as many questions after it as a real skill's would), still unique. */
export const bankId = (n: number) =>
  `${hex(Math.imul(n, 2654435761) >>> 0, 8)}-0000-4000-8000-${hex(n)}`;

/** The row's other columns, as production keeps them: provenance, import and review fields, most of
 *  them short or null. None of them is read by a student's quiz. */
const OTHER_COLUMNS = (n: number) => ({
  question_type: "multiple_choice",
  difficulty: "medium",
  numeric_tolerance: null,
  desmos_strategy: null,
  hint: null,
  image_url: null,
  image_alt: null,
  image_storage_path: null,
  display_order: 0,
  passage_intro: null,
  passage_a: null,
  passage_b: null,
  figure_kind: null,
  figure_table_data: null,
  figure_chart_data: null,
  figure_graph_data: null,
  figure_geometry_data: null,
  figure_svg: null,
  figure_spec: null,
  explanation_figure: null,
  raw_question_text: null,
  answer_source: "official_key",
  content_hash: hex(n * 7919, 32),
  created_at: "2026-11-22T03:14:15.926535+00:00",
  updated_at: "2026-12-01T09:26:53.589793+00:00",
  is_flagged: false,
  flag_count: 0,
  import_status: "imported",
  import_flag_reason: null,
  import_flag_type: null,
  source_pdf: `practice-test-${n % 10}.pdf`,
  source_page: 1 + (n % 40),
  source_provider: "box",
  source_identity_required: true,
  source_document_id: String(1892236064593 + (n % 50)),
  source_provider_version_id: String(2087157735793 + (n % 50)),
  source_version: hex(n * 104729, 64),
  source_section: null,
  source_module: "M1",
  source_question_number: 1 + (n % 27),
  source_occurrence: 1,
  archived_at: null,
  selected_official_answer: "A",
  verified_answer: "A",
  answer_key_status: "verified",
  answer_verification_status: "verified",
  math_notation_checked_at: null,
  math_notation_status: null,
  difficulty_source: "reviewed",
  release_tier: null,
  generator: null,
  comparison_key: null,
});

/** `generatedPerSkill` more questions a skill are generated ones, tagged and keyed like the rest but
 *  not servable (public.servable: show_graded_generated is off unless the admin turns it on), as about
 *  three in four of the real bank's tagged questions are; a read that samples before the gate spends
 *  most of its sample on them. */
export function memoryBank(
  options: { perSkill?: number; evidenceKb?: number; generatedPerSkill?: number } = {}
) {
  const perSkill = options.perSkill ?? 60;
  const generatedPerSkill = options.generatedPerSkill ?? perSkill * 2;
  const pad = "x".repeat(Math.round((options.evidenceKb ?? 1) * 1024));
  const quiz_questions: Row[] = [];
  const answer_choices: Row[] = [];
  const answer_key_entries: Row[] = [];
  const question_skills72: Row[] = [];
  let n = 0;
  for (const skill of CATALOG_SKILLS) {
    const readers = SKILLS72.filter((s) =>
      (BRIDGE[s.name] ?? []).some((sub) => sub.split("--")[0] === skill.id)
    );
    for (let i = 0; i < perSkill + generatedPerSkill; i++) {
      const generated = i >= perSkill;
      n++;
      const id = bankId(n);
      const choices = ["A", "B", "C", "D"].map((letter, k) => ({
        id: `c0000000-0000-4000-8000-${hex(n * 4 + k)}`,
        question_id: id,
        letter,
        choice_text: `Choice ${letter} for question ${n}, worded at some length so it reads like one.`,
        choice_table_data: null,
      }));
      const question = {
        id,
        node_id: null,
        concept_slug: null,
        domain: skill.domainId,
        subject: skill.subject,
        topic_cluster: clusterLabelsForDomain(skill.domainId as SATDomain)[0],
        is_live: true,
        publish_status: "publish_ready",
        difficulty_level: 1 + (i % 7),
        answer_format: "multiple_choice",
        passage: skill.subject === "math" ? null : `Passage ${n}. `.repeat(60),
        question_text: `Question ${n} of ${skill.label}: which choice is right? `.repeat(3),
        correct_answer: "A",
        explanation_text: `Why A is right for question ${n}. `.repeat(15),
        explanation_per_choice: { A: "Right.", B: "Wrong.", C: "Wrong.", D: "Wrong." },
        origin: generated ? "generated" : "original",
        pool: "practice",
        practice_plan: true,
        servable: !generated,
        ...OTHER_COLUMNS(n),
        ...(generated
          ? { release_tier: "graded", generator: { checks: { variant_family: null } } }
          : {}),
        answer_choices: choices,
      };
      const stable = `stable-${n}`;
      const tags = {
        schema_version: 1,
        stable_question_id: stable,
        catalog_skill_id: skill.id,
        catalog_domain_id: skill.domainId,
        domain_label: skill.domainLabel,
        skill_label: skill.label,
        tag_binding_manifest_sha256: "c".repeat(64),
        content_sha256: "a".repeat(64),
        student_content_sha256: "b".repeat(64),
        question_payload_sha256: catalogQuestionPayloadHash(
          question as unknown as QuizQuestionWithChoices
        ),
      };
      // a generated key as src/lib/generator/store.ts evidenceFor writes it
      const generatedEvidence = {
        schema: "KARMAN_GENERATED_V1",
        origin: "generated",
        stable_question_id: stable,
        approved_tags: tags,
        B_package_sha256: "a".repeat(64),
        B_student_sha256: "b".repeat(64),
        independent_D_record: {
          skill: skill.label,
          domain: skill.domainLabel,
          level: question.difficulty_level,
          reason: `Made by the item model template-${n % 9} for the skill "${skill.label}".`,
        },
        independent_D_review_sha256: "d".repeat(64),
        student_publication_allowed: true,
        generator: {
          kind: "template",
          template: `template-${n % 9}`,
          seed: n,
          batch: "2026-11-22",
          skill72: readers[0]?.id ?? null,
        },
      };
      const evidence = generated
        ? generatedEvidence
        : {
            question_id: stable,
            B_package_sha256: "a".repeat(64),
            B_student_sha256: "b".repeat(64),
            student_publication_allowed: true,
            D_original_record: {
              stable_question_id: stable,
              content_sha256: "a".repeat(64),
              selectable_skill: skill.label,
              uncertain: false,
              selectable_for_downstream: true,
            },
            approved_tags: tags,
            reviewer_notes: pad,
          };
      const { answer_choices: _c, ...row } = question;
      void _c;
      quiz_questions.push(row);
      answer_choices.push(...choices);
      answer_key_entries.push({
        id: `e0000000-0000-4000-8000-${hex(n)}`,
        question_id: id,
        raw_model_response: evidence,
      });
      if (readers.length)
        question_skills72.push({ question_id: id, skill_id: readers[i % readers.length].id });
    }
  }
  return { quiz_questions, answer_choices, answer_key_entries, question_skills72 };
}
