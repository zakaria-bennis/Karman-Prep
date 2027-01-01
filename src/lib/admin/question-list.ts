// Which questions an admin list shows, kept in the page's address: the filters, the page, or one question by
// its id. The bank holds tens of thousands, so a page is read at a time and the filters are asked of the
// database, never worked out in the browser over the rows that happened to come.
import { CLUSTER_BY_DOMAIN, SAT_DOMAINS } from "@/lib/question-bank/taxonomy";

/** Questions on one page. */
export const PAGE_SIZE = 100;
/** Bank questions "Auto-accept" takes in one press. */
export const ACCEPT_AT_ONCE = 1000;
/** The filter for a question with no file, or no domain. */
export const NONE = "(unknown)";

export interface QuestionList {
  subject?: "reading" | "math";
  status?: "ok" | "needs_review";
  /** A stored domain, or NONE. */
  domain?: string;
  figure?: "yes" | "no";
  /** A file's name, or NONE. */
  source_pdf?: string;
  /** Without it, archived questions are left out. */
  archive?: "with" | "only";
  /** One question by its id, whatever the filters. */
  id?: string;
  /** From 1. */
  page: number;
}

export type Params = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isQuestionId = (value: string) => UUID.test(value.trim());

const one = <T extends string>(value: unknown, of: readonly T[]): T | undefined =>
  of.find((v) => v === value);

export const DOMAINS = [
  ...SAT_DOMAINS.map((d) => ({ value: d as string, label: CLUSTER_BY_DOMAIN[d] })),
  { value: NONE, label: "No domain" },
];

export const STATUS_WORD = { ok: "Accepted", needs_review: "Needs review" } as const;

/** What became of a question, in a word or two. Out of the bank comes before anything else. A generated one goes by
 *  what the founder said of it in Review: it is in the bank from the moment it is made, so its status says nothing. */
export function statusOf(q: {
  import_status?: string | null;
  archived_at?: string | null;
  origin?: string | null;
  verdict?: string | null;
}): { word: string; good: boolean } {
  if (q.archived_at) return { word: "Archived", good: false };
  if (q.import_status === "needs_review") return { word: STATUS_WORD.needs_review, good: false };
  if (q.origin !== "generated") return { word: STATUS_WORD.ok, good: true };
  if (q.verdict === "approved") return { word: "Approved", good: true };
  if (q.verdict === "rejected") return { word: "Rejected", good: false };
  return { word: q.verdict === "needs_fixing" ? "Needs fixing" : "Not read yet", good: false };
}

export function pageNumber(value: unknown): number {
  const n = typeof value === "string" && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return Math.max(1, n);
}

export function readList(params: Params): QuestionList {
  const text = (key: string) => {
    const v = params[key];
    return typeof v === "string" && v ? v : undefined;
  };
  const id = text("id");
  return {
    subject: one(params.subject, ["reading", "math"]),
    status: one(params.status, ["ok", "needs_review"]),
    domain: DOMAINS.find((d) => d.value === params.domain)?.value,
    figure: one(params.figure, ["yes", "no"]),
    source_pdf: text("source_pdf"),
    archive:
      params.archived_only === "true"
        ? "only"
        : params.include_archived === "true"
          ? "with"
          : undefined,
    id: id && isQuestionId(id) ? id.trim().toLowerCase() : undefined,
    page: pageNumber(params.page),
  };
}

/** The address of a list. What is left out of it is the default. */
export function listHref(base: string, list: Partial<QuestionList>): string {
  const q = new URLSearchParams();
  for (const key of ["subject", "status", "domain", "figure", "source_pdf", "id"] as const)
    if (list[key]) q.set(key, list[key]);
  if (list.archive) q.set(list.archive === "only" ? "archived_only" : "include_archived", "true");
  if (list.page && list.page > 1) q.set("page", String(list.page));
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

/** How many pages, and the page to show: a page past the end is the last one. */
export function pageAt(total: number, wanted: number) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, wanted), pages);
  return { page, pages, from: (page - 1) * PAGE_SIZE, to: page * PAGE_SIZE - 1 };
}
