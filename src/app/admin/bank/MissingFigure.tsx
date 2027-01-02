import { drawnFigure, type QuestionFigure } from "@/lib/figures/question-figure";

/** The import marked a picture or a table, and the question carries none: said here, for the student page shows nothing. */
export function MissingFigure({
  q,
}: {
  q: Pick<
    QuestionFigure,
    | "figure_kind"
    | "figure_table_data"
    | "figure_chart_data"
    | "figure_geometry_data"
    | "image_url"
    | "figure_svg"
    | "figure_spec"
  >;
}) {
  if (!q.figure_kind || drawnFigure(q)) return null;
  const what = { table: "table", chart: "chart" }[q.figure_kind as string] ?? "figure";
  return (
    <p className="wb-alert mb-4">
      The {what} is missing. The import marked one here and kept nothing to draw, so students see
      the question without it.
    </p>
  );
}
