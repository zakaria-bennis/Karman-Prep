/*
 * Server only. One database round trip for a quiz's questions: public.catalog_pool_rows (migration
 * 20261204010000_catalog_pool_rows.sql, its window and ranking replaced by
 * 20261204020000_catalog_pool_rows_sample.sql) applies the pool reader's filters in one query and returns
 * each question with only the parts of its reviewed evidence the admission check reads. Sub-second
 * starts (owner, 2026-12-03): an endless start on the Math section made some 90 reads (7.5 MB), one
 * after another in rounds, to keep about 300 questions.
 *
 * Nothing about what is admitted changes: every row still goes through the same TypeScript checks the
 * pool reader runs (catalog-question-pool.ts: the reviewed tags, the seal, the variants' real
 * questions), so the database only reads less.
 *
 * A failed or slow call fails the read: no other way of reading is tried (2026-12-06: when the call
 * timed out, the old way of reading took up to 73 seconds more while the student watched the loading
 * screen). The call is given POOL_READ_LIMIT_MS; the start then shows its usual failed-start message
 * with Try again and Back.
 */
import { createAdminClient } from "@/lib/supabase/server";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";
import { timedStep } from "@/lib/perf/start-timing";

/** The evidence fields the admission check reads (readCatalogQuestionScope,
 *  numericAnswerSetFromEvidence), wherever the evidence sits. */
export const EVIDENCE_KEYS = [
  "approved_tags",
  "question_id",
  "stable_question_id",
  "B_package_sha256",
  "B_student_sha256",
  "D_original_record",
  "independent_D_record",
  "independent_D_review_sha256",
  "D_classification_record",
  "D_classification_sha256",
  "student_publication_allowed",
  "numeric_answer_set",
] as const;
/** And the envelope's own fields (a generated key keeps its evidence under `evidence`). */
export const ENVELOPE_KEYS = ["kind", "evidence", "generated_key_artifact_sha256"] as const;

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const pick = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.fromEntries(Object.entries(value).filter(([key]) => keys.includes(key)));

/** What public.catalog_admission_evidence keeps of an answer key's evidence: only the fields the check
 *  reads, each present key kept with its value as it is (a null stays null) and an absent one absent,
 *  so the check answers the same on it as on the whole document. Anything that is not an object comes
 *  back as it was. The SQL twin is held to this by catalog-pool-rows.pg.test.ts. */
export function admissionEvidence(raw: unknown): unknown {
  if (!isObject(raw)) return raw;
  const out = pick(raw, [...ENVELOPE_KEYS, ...EVIDENCE_KEYS]);
  if (isObject(out.evidence)) out.evidence = pick(out.evidence, EVIDENCE_KEYS);
  return out;
}

/** One row of public.catalog_pool_rows. */
export type PoolRow = {
  /** The group asked for (a Library skill or a catalog skill), or the catalog skill for `onlyIds`. */
  group_id: string;
  /** The catalog skill whose tag the key carries. */
  skill_id: string;
  /** How many answer key rows the question has (any skill). */
  key_rows: number;
  /** admissionEvidence of its key row. */
  evidence: unknown;
  /** The question as `select *, answer_choices(*)` gives it. */
  question: Record<string, unknown>;
};

export type PoolRowsQuery = {
  /** The catalog skills a question may be admitted under (subject, domain and topic clusters
   *  come from the catalog here). */
  skills: readonly string[];
  /** Where the questions come from: a Library skill's tags or a catalog skill's answer keys. */
  groups?: readonly { id: string; kind: "tag72" | "catalog" }[];
  /** Or these questions. */
  onlyIds?: readonly string[];
  minimumDifficulty: number;
  maximumDifficulty: number;
  practiceSet: boolean;
  /** At most this many a group, from a window starting at `from` (wrapping round to the lowest ids
   *  only when the group runs out above it), ranked by place in that window, never by id. */
  perGroup?: number;
  from?: string;
  /** How many rows the window holds (default three times `perGroup`). */
  scan?: number;
  /** Only questions with exactly one answer key row (every sampled caller needs its evidence). */
  singleKey?: boolean;
  /** Never-answered by this student first. */
  student?: string;
  /** A time (ms since epoch) the read must end by, when it shares one limit with other reads of the
   *  same start (daily-ten-bank.ts); the read never gets more than POOL_READ_LIMIT_MS. */
  deadline?: number;
};

/** How long the one read may take before the start gives up on it: just under the 8 s statement
 *  timeout PostgREST's role has on live, so only a read the database would cancel anyway fails here.
 *  A slow but working read is never cut (live, 2026-12-05, a first time trial took 3.4 s and a first
 *  endless 2.4 s while the machine was short of CPU). */
/** Less time than this left before a shared deadline: the read is not started. */
export const MIN_READ_MS = 250;
export const POOL_READ_LIMIT_MS = 7500;

/** The one read failed or ran out of time: the start fails with its usual message. */
export class PoolReadError extends Error {
  constructor() {
    super("Questions could not be read in time");
    this.name = "PoolReadError";
  }
}

/** The rows. Throws PoolReadError when the call fails or takes over POOL_READ_LIMIT_MS. */
export async function readPoolRows(query: PoolRowsQuery): Promise<PoolRow[]> {
  const skills = CATALOG_SKILLS.filter((skill) => query.skills.includes(skill.id));
  if (!skills.length || (!query.groups?.length && !query.onlyIds?.length)) return [];
  const catalog = skills.map((skill) => ({
    id: skill.id,
    subject: skill.subject,
    domain: skill.domainId,
    clusters: clusterLabelsForDomain(skill.domainId as SATDomain),
  }));
  type Read = { data: unknown; error: { code?: string; message?: string } | null };
  const db = createAdminClient() as unknown as {
    rpc: (
      name: string,
      args: Record<string, unknown>
    ) => PromiseLike<Read> & { abortSignal?: (signal: AbortSignal) => PromiseLike<Read> };
  };
  const limitMs = Math.min(
    POOL_READ_LIMIT_MS,
    query.deadline === undefined ? POOL_READ_LIMIT_MS : query.deadline - Date.now()
  );
  // too little time left for a read to come back: fail now rather than start one that cannot finish
  if (limitMs < MIN_READ_MS) throw new PoolReadError();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { data, error } = await timedStep(
      "pool_rows",
      () => {
        const call = db.rpc("catalog_pool_rows", {
          p_catalog: catalog,
          p_groups: query.groups?.length ? query.groups : null,
          p_only_ids: query.onlyIds?.length ? [...new Set(query.onlyIds)] : null,
          p_min: query.minimumDifficulty,
          p_max: query.maximumDifficulty,
          p_practice_set: query.practiceSet,
          p_per_group: query.perGroup ?? null,
          p_from: query.from ?? null,
          p_scan: query.scan ?? null,
          p_single_key: query.singleKey === true,
          p_student: query.student ?? null,
        });
        const controller = new AbortController();
        const sent =
          typeof call.abortSignal === "function" ? call.abortSignal(controller.signal) : call;
        // the request is cancelled at the limit, and the read fails then even if it does not stop
        const late = new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new PoolReadError());
          }, limitMs);
        });
        return Promise.race([Promise.resolve(sent), late]);
      },
      (read) => (Array.isArray(read.data) ? read.data.length : undefined)
    );
    if (error || !Array.isArray(data)) {
      console.error("[catalog pool] the one read failed", error?.message ?? "no rows");
      throw new PoolReadError();
    }
    return data as PoolRow[];
  } catch (error) {
    if (!(error instanceof PoolReadError))
      console.error("[catalog pool] the one read failed", error);
    throw error instanceof PoolReadError ? error : new PoolReadError();
  } finally {
    clearTimeout(timer);
  }
}
