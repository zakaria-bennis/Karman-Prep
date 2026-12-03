// A made-up question bank in the shape the database keeps it (quiz_questions with answer_choices,
// answer_key_entries with reviewed evidence, question_skills72 tags), every question passing the real
// admission checks, for memory-supabase.ts. Sizes are set near the real bank's so a flow's bytes mean
// something: a passage and explanations per question, and the reviewer's record padded to `evidenceKb`.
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

export function memoryBank(options: { perSkill?: number; evidenceKb?: number } = {}) {
  const perSkill = options.perSkill ?? 60;
  const pad = "x".repeat((options.evidenceKb ?? 6) * 1024);
  const quiz_questions: Row[] = [];
  const answer_choices: Row[] = [];
  const answer_key_entries: Row[] = [];
  const question_skills72: Row[] = [];
  let n = 0;
  for (const skill of CATALOG_SKILLS) {
    const readers = SKILLS72.filter((s) =>
      (BRIDGE[s.name] ?? []).some((sub) => sub.split("--")[0] === skill.id)
    );
    for (let i = 0; i < perSkill; i++) {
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
        origin: "original",
        pool: "practice",
        practice_plan: true,
        servable: true,
        answer_choices: choices,
      };
      const stable = `stable-${n}`;
      const evidence = {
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
        approved_tags: {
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
        },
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
