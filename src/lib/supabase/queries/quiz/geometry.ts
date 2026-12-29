// ============================================================
// Selectors for the geometry/3D review queue
// (/admin/questions/geometry-review).
//
// Phase 9D/9E extract structure into figure_geometry_data but
// DON'T promote it to a student-facing renderer — the screenshot
// keeps rendering ("clean-looking wrong geometry is more dangerous
// than a real screenshot"). This queue surfaces "here's what we
// extracted" next to the original screenshot so an admin can build
// a track record of extraction quality before v2 promotes geometry
// to a real SVG render.
//
// There's no pending/live split (geometry always renders as the
// screenshot in v1) — just one worklist of every extraction.
// ============================================================

import { pageAt } from "@/lib/admin/question-list";
import { createAdminClient } from "@/lib/supabase/server";

/** The figure_geometry_data shape (2D geometry OR 3D solid), as
 *  written by scripts/lib/figure-geometry-logic.mjs. Both variants
 *  share `kind` + `notes`; the rest is per-dimensionality. */
/** A corner by its letter, or by its place on the picture where it has none. */
type Corner = string | { label?: string | null; x?: number | null; y?: number | null };

export interface GeometryData {
  kind?: "geometric" | "3d_shape";
  // 2D geometry
  shapes?: Array<{
    kind?: string;
    label?: string | null;
    vertices_or_points?: Array<{ label?: string; x?: number | null; y?: number | null }>;
  }>;
  angle_markings?: Array<{
    at_vertex?: Corner | null;
    measure?: string | null;
    right_angle?: boolean;
  }>;
  length_markings?: Array<{ on_segment?: Corner[]; value?: string | null }>;
  relationships?: Array<{ kind?: string; between?: Array<Corner | Corner[]> }>;
  // 3D shapes
  solid_kind?: string;
  is_net?: boolean;
  dimensions?: Array<{ label?: string; value?: string | null }>;
  labels?: string[];
  // shared
  notes?: string | null;
  extracted_by?: string;
}

export interface GeometryReviewRow {
  question_id: string;
  source_pdf: string | null;
  source_page: number | null;
  subject: string;
  domain: string | null;
  question_text: string;
  image_url: string | null;
  image_alt: string | null;
  /** The AI's extracted geometry/3D structure. */
  geometry_data: GeometryData;
  /** "geometric" | "3d_shape" — drives the badge + which fields show. */
  kind: string;
  /** Model's self-reported / pipeline confidence, if present. */
  confidence: number | null;
  /** Where the admin lands when they click into the question. */
  inspect_href: string;
}

const SELECT =
  "id, source_pdf, source_page, subject, domain, question_text, image_url, image_alt, figure_geometry_data, figure_quality";

export type GeometryKind = "geometry" | "3d";

/** A page of the list, and the true count of it. */
export interface GeometryPage {
  rows: GeometryReviewRow[];
  total: number;
  page: number;
  pages: number;
}

/** The part of a query the kind needs. */
interface Narrow {
  eq(column: string, value: string): Narrow;
  not(column: string, operator: string, value: null): Narrow;
  or(filters: string): Narrow;
}

const KIND = "figure_geometry_data->>kind";
/** Without a kind, all of them. One that names no kind is 2D geometry. */
function narrow<Q>(query: Q, kind?: GeometryKind): Q {
  let q = (query as unknown as Narrow).not("figure_geometry_data", "is", null);
  if (kind === "3d") q = q.eq(KIND, "3d_shape");
  if (kind === "geometry") q = q.or(`${KIND}.is.null,${KIND}.neq.3d_shape`);
  return q as unknown as Q;
}

/** One page of the geometry/3D extractions, by file and then by page,
 *  so an admin can review a PDF top-to-bottom. */
export async function selectGeometryPage(
  kind: GeometryKind | undefined,
  wanted: number
): Promise<GeometryPage> {
  const total = await countGeometryReviews(kind);
  const { page, pages, from, to } = pageAt(total, wanted);
  if (total === 0) return { rows: [], total, page, pages };
  const { data, error } = await narrow(
    createAdminClient().from("quiz_questions").select(SELECT),
    kind
  )
    .order("source_pdf", { ascending: true, nullsFirst: false })
    .order("source_page", { ascending: true, nullsFirst: false })
    // figures of one page of a file have no order of their own: without this, one could show on two pages
    .order("id", { ascending: true })
    .range(from, to);
  if (error) throw error;
  const rows = (data ?? [])
    .filter((r) => r.figure_geometry_data != null)
    .map((r) => {
      const geometry = r.figure_geometry_data as unknown as GeometryData;
      const quality = (r.figure_quality ?? null) as { extraction_model_confidence?: number } | null;
      return {
        question_id: r.id,
        source_pdf: r.source_pdf,
        source_page: r.source_page,
        subject: r.subject,
        domain: r.domain,
        question_text: r.question_text,
        image_url: r.image_url,
        image_alt: r.image_alt,
        geometry_data: geometry,
        kind: geometry.kind ?? "geometric",
        confidence:
          typeof quality?.extraction_model_confidence === "number"
            ? quality.extraction_model_confidence
            : null,
        inspect_href: `/admin/questions/inspect/${r.id}`,
      };
    });
  return { rows, total, page, pages };
}

/** How many there are, without reading any. */
export async function countGeometryReviews(kind?: GeometryKind): Promise<number> {
  const { count, error } = await narrow(
    createAdminClient().from("quiz_questions").select("id", { count: "exact", head: true }),
    kind
  );
  if (error) throw error;
  return count ?? 0;
}
